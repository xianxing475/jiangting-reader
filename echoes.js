import {ctx,hash} from './host.js';
import {storyKey,visibleReply,compactText,label,ties} from './stage-data.js';
import {isLive,simpleText} from './scene-reading.js';
import {action} from './dialogs.js';
import {node} from './ui.js';
import {message} from './stage-dialog.js';

const plain=text=>text.toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const fragments=text=>[...new Set(text.split(/[。！？!?\n“”「」『』]/u).map(v=>label(v,92)).filter(v=>plain(v).length>=6))];
const groups=[
    ['promise',/答应|一定会|说好了|约定|发誓|承诺|说到做到|兑现|等我|守约|失约|一言为定|我回来了/u],
    ['clue',/暗号|线索|伏笔|真相|秘密|密语|谜底|原来如此|终于明白|当年|那件事/u],
    ['place',/故地|重游|车站|码头|河畔|老宅|故乡|站台|街角|桥头|客栈|咖啡馆|老地方|旧址/u],
    ['person',/初遇|初次见面|重逢|好久不见|相见|又见面|重聚|再见到|再会/u],
    ['item',/怀表|项链|戒指|信物|照片|信封|吊坠|钥匙|手链|车票|玉佩|发簪|手帕|旧物|徽章|围巾/u]
];
const interests=text=>groups.flatMap(([type,re])=>{
    const m=re.exec(text);return m?[{type,word:m[0]}]:[];
});
function addIndex(map,k,record){
    const a=map.get(k);
    if(a){a.push(record);if(a.length>160)a.shift()}
    else map.set(k,[record]);
}
export function echoIndex(notify){
    let exact=new Map(),topics=new Map(),keys=new Map(),built=0,timer=0,epoch=0,sigs=[],units=0;
    let bound=0;
    function reset(){
        epoch++;clearTimeout(timer);timer=0;bound=0;built=0;units=0;
        sigs=[];exact.clear();topics.clear();keys.clear();
    }
    function ensure(until){
        bound=Math.max(bound,Math.min(until,ctx().chat?.length||0));
        if(timer||built>=bound)return;
        const ticket=epoch;
        const run=()=>{
            timer=0;
            if(ticket!==epoch)return;
            if(document.hidden){timer=setTimeout(run,750);return}
            const rows=ctx().chat||[],start=performance.now();
            while(built<bound&&built<rows.length){
                const id=built++,msg=rows[id];
                if(visibleReply(msg)){
                    const key=storyKey(msg);
                    keys.set(key,id);sigs[id]=key;
                    const text=simpleText(msg);
                    if(text){
                        const sample=text.length>7800?text.slice(0,3900)+'\n'+text.slice(-3900):text;
                        const phrases=fragments(sample);
                        for(const phrase of phrases.slice(0,36)){
                            const ref={key,id,text:phrase};
                            if(units<55000){addIndex(exact,hash(plain(phrase)),ref);units++}
                            for(const {type,word} of interests(phrase))addIndex(topics,type,{...ref,type,word});
                        }
                    }
                }
                if(performance.now()-start>4)break;
            }
            if(built<bound&&built<rows.length)timer=setTimeout(run,26);
            else notify();
        };
        timer=setTimeout(run,45);
    }
    function valid(record,limit){
        const m=ctx().chat?.[record.id];
        return record.id>=0&&record.id<limit&&visibleReply(m)&&record.key===storyKey(m)&&
            compactText(simpleText(m)).includes(compactText(record.text));
    }
    function lookup(page,settings,cue,full=true){
        const matches=[],pool=[],seen=new Set();
        if(!page)return {matches,pool};
        const current=compactText(page.text),at=page.id;
        const append=(to,ref,type,how)=>{
            if(!ref||!ref.text||!ref.key||seen.has(ref.key)||!valid(ref,at))return;
            seen.add(ref.key);to.push({...ref,type,how});
        };
        for(const r of settings?.links||[])if(r.to===page.key&&current.includes(compactText(r.anchor)))
            append(matches,{key:r.from,id:keys.get(r.from),text:r.old},'manual','手动');
        if(cue?.past)append(matches,{key:cue.past,id:keys.get(cue.past),text:cue.old},cue.tie||'clue','智能');
        for(const f of fragments(page.text)){
            const name=plain(f),hits=exact.get(hash(name));
            if(!hits)continue;
            for(const record of hits.slice().reverse()){
                if(plain(record.text)===name)append(matches,record,'line','原句');
                if(matches.length>=5)break;
            }
            if(matches.length>=5)break;
        }
        if(!full)return {matches,pool};
        for(const {type,word} of interests(page.text)){
            const hits=topics.get(type)||[];
            const shortlist=hits.filter(r=>r.id<at);
            const sorted=[...shortlist.filter(r=>r.word===word).reverse(),...shortlist.slice(-4).reverse(),...shortlist.slice(0,2)];
            let selected=0;
            for(const ref of sorted){
                const size=pool.length;
                append(pool,ref,type,'相关原文');
                if(pool.length>size)selected++;
                if(selected>=3||pool.length>=7)break;
            }
        }
        if(pool.length<5){
            for(let id=at-1;id>=Math.max(0,at-15)&&pool.length<5;id--){
                if(!sigs[id]||seen.has(sigs[id]))continue;
                const text=fragments(simpleText(ctx().chat[id])).at(-1);
                if(text)append(pool,{key:sigs[id],id,text},'line','近期');
            }
        }
        return {matches:matches.slice(0,8),pool:pool.slice(0,7)};
    }
    return {ensure,reset,lookup,valid,length:()=>built,idFor:k=>keys.get(k),busy:()=>!!timer};
}
export function openEchoes(env,page,focus,back){
    const {journal,pop,store,recall,finder,cueFor}=env;
    if(!isLive(page))return env.notify('请把要关联的段落放到屏幕中。');
    const snap=journal.state().book;
    const text=label(focus||page.mid.text,92);
    const live=()=>journal.state().book===snap&&isLive(page);
    function start(){
        if(!live())return;
        finder.ensure(page.id);
        const saved=env.data();
        pop.open('stage-echo','前文呼应',(main,end,dispose)=>{
            let timer=0,closed=false;
            dispose(()=>{closed=true;clearTimeout(timer)});
            const info=message(),list=node('div','jt38-list');
            main.append(node('small','jt2-muted','这一页 · #'+page.id),node('blockquote','',text),info,list);
            const present=saved.notes.some(n=>n.key===page.key&&n.text===text);
            const mark=action(present?'取消记住':'记住这句',()=>{
                if(!live())return;
                const data=env.data(),notes=data.notes.filter(v=>v.key!==page.key||v.text!==text);
                if(!present){
                    if(notes.length>=40){info.textContent='已记住 40 句，请先取消一条。';return}
                    notes.unshift({key:page.key,text});
                }
                if(store({notes}))start();
            },'jt2-filled');
            const append=(r,button)=>{
                const card=node('article','jt38-row'),bar=node('div','jt38-buttons');
                const title=ties[r.type]||'原句';
                const visit=action('去原文',()=>{
                    if(!live()||!finder.valid(r,page.id)){info.textContent='原文已改变。';return}
                    recall.visit(r.id,{verify:m=>visibleReply(m)&&storyKey(m)===r.key,focusText:true});
                });
                bar.append(node('small','jt2-muted','#'+r.id+' · '+r.how+' · '+title),visit);
                if(button)bar.append(button);
                card.append(bar,node('p','',r.text));list.append(card);
            };
            function render(){
                if(closed||!live())return;
                if(finder.busy()){
                    info.textContent='正在本地查找已读段落…';timer=setTimeout(render,220);return;
                }
                const {matches,pool}=finder.lookup(page,saved,cueFor(page));
                info.textContent=matches.length?'找到 '+matches.length+' 处本页呼应。':'这段没有完全相同的前文。可从早先楼层记住一句，再回到这里关联。';
                for(const r of matches){
                    const remove=r.type==='manual'?action('解除',()=>{
                        if(live()&&store({links:env.data().links.filter(x=>x.from!==r.key||x.to!==page.key||x.old!==r.text)}))start();
                    }):null;
                    append(r,remove);
                }
                const old=saved.notes.map(n=>({...n,id:finder.idFor(n.key),type:'manual',how:'已记住'}))
                    .filter(n=>finder.valid(n,page.id)&&!matches.some(m=>m.key===n.key&&m.type==='manual'));
                if(old.length)list.append(node('h3','','可关联的前文'));
                for(const r of old){
                    append(r,action('关联到此处',()=>{
                        if(!live()||!finder.valid(r,page.id))return;
                        if(env.data().links.length>=160){info.textContent='关联已满，请先解除不再需要的关联。';return}
                        const link={from:r.key,to:page.key,old:r.text,anchor:text.slice(0,64)};
                        if(store({links:[link,...env.data().links]}))start();
                    }));
                }
                const related=pool.filter(v=>v.how!=='近期'&&!old.some(q=>q.key===v.key));
                if(related.length)list.append(node('h3','','相关原句 · 仅按词语查找'));
                related.forEach(r=>append(r));
                if(saved.notes.length){
                    const remove=action('清理已记住的句子',()=>{
                        if(!remove.dataset.again){remove.dataset.again='1';remove.textContent='确认清理全部 '+saved.notes.length+' 句，保留已有关联';return}
                        if(live()&&store({notes:[]}))start();
                    });
                    list.append(remove);
                }
            }
            render();end.append(action('返回',back),mark);
        });
    }
    start();
}
