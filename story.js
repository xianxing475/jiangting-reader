import {identity} from './memory.js';
import {byId,ctx,stamp,bookKey,readableTurn,generating} from './state.js';
import {earlierBoundary,blocks,bodyText,ordinary,wordsOf,segmentOf,version} from './passage.js';
import {node} from './ui.js';
import {field,action} from './dialogs.js';

const topics=[['person','人物'],['place','地点'],['object','物件'],['event','事件'],['clue','伏笔']];
const topicName=k=>topics.find(([id])=>id===k)?.[1]||'事件';
const same=(m,ref)=>m&&stamp(m)===ref.stamp&&(ref.swipe==null||version(m)===ref.swipe);
const head=s=>Array.from(s).slice(0,72).join('');
const pad=n=>String(n).padStart(2,'0');

// Extractive recap of the latest readable paragraphs. The limit is the first
// line of the current viewport, even in a single very long opening. Everything
// after that point, including the rest of its paragraph, is left untouched.
function *before(chat,at){
    const edge=earlierBoundary(chat,at);
    let m=chat.querySelector(':scope>.mes[mesid="'+at.id+'"]'),count=0;
    for(;m&&count<30;m=m.previousElementSibling){
        yield;
        const id=Number(m.getAttribute('mesid')),msg=ctx().chat[id];
        if(!m.matches('.mes[mesid]')||id>at.id||!readableTurn(msg)||!m.getClientRects().length)continue;
        const text=m.querySelector(bodyText);
        if(!text)continue;
        const last=id===at.id?(edge?.i??-1):Infinity;
        for(let i=Math.min(text.children.length-1,last);i>=0&&count<30;i--){
            yield;
            const p=text.children[i];
            if(!p.matches(blocks)||!ordinary(p))continue;
            let source=wordsOf(p).text;
            if(id===at.id&&i===last)source=source.slice(0,edge?.at||0);
            const offset=Math.max(0,source.length-900);
            const lines=source.slice(offset).matchAll(/[^。！？!?\n]+[。！？!?…]*[”’」』]*/gu);
            let best=null;
            for(const part of lines){
                const s=part[0].trim();
                if(!s||s.length<4||s.startsWith('/')||s.includes('{{'))continue;
                const weight=(s.length>=12&&s.length<=90?3:0)+(/[“「？！!?]/.test(s)?1:0)+
                    (/终于|却|忽然|决定|发现|原来|答应|因为|于是|只见|突然|没想到|告诉|离开|回来|交给|转身|随后|记得/.test(s)?2:0);
                if(!best||weight>=best.weight){
                    const clip=Array.from(s).slice(0,108).join('');
                    best={weight,clip,more:clip.length<s.length,start:offset+part.index+part[0].indexOf(s)};
                }
            }
            if(!best)continue;
            count++;
            yield {...best,id,stamp:stamp(msg),swipe:version(msg),mine:!!msg.is_user,i};
        }
    }
}
function selectScenes(all,limit){
    const items=[],seen=new Set();
    for(const r of all){
        if(!seen.has(r.clip)){seen.add(r.clip);items.push(r)}
    }
    if(items.length<=limit)return items.reverse();
    // Cover distinct moments. Always include the most recent reading point.
    const chosen=[items[0]],span=(items.length-1)/(limit-1);
    for(let i=0;i<limit-1;i++){
        const group=items.slice(1+Math.floor(span*i),1+Math.floor(span*(i+1)));
        group.sort((a,b)=>b.weight-a.weight);
        if(group.length)chosen.push(group[0]);
    }
    return chosen.reverse();
}

export function createStory({prefs,enabled,pop,journal,notify,route,recall,studio}){
    const chat=byId('chat'),key=()=>bookKey(prefs.scope,ctx());
    const ready=()=>enabled()&&key()&&journal.state().available&&!generating()&&!journal.state().busy;
    function recap(){
        const session=key(),at=journal.anchor(true);
        if(!ready()||!at){notify('等聊天内容加载完再看前情。');return}
        pop.open('recap','前情回顾',(main,end,dispose)=>{
            const tip=node('small','jt34-locator','从这页之前的正文摘选 · 仅在本机');
            const list=node('div','jt34-recap'),status=node('small','jt2-muted','正在整理…');
            status.setAttribute('role','status');
            const extra=action('多看几段',()=>{wide=!wide;paint()});
            const close=action('继续阅读',pop.close,'jt2-filled');
            main.append(tip,list);end.append(status,extra,close);extra.hidden=true;
            const source=before(chat,at),items=[];
            let closed=false,job=0,wide=false;
            dispose(()=>{closed=true;clearTimeout(job);source.return()});
            function valid(){return !closed&&ready()&&session===key()}
            function paint(){
                if(!valid())return;
                const picks=selectScenes(items,wide?7:3);
                list.replaceChildren();
                extra.hidden=selectScenes(items,7).length<=3;
                extra.textContent=wide?'精简':'多看几段';
                status.textContent=picks.length?picks.length+' 段原文':'';
                if(!picks.length){
                    list.append(node('p','jt2-blank','这页之前还没有可摘选的普通正文。向下读一段再来看看，或先载入更早的楼层。'));
                    return;
                }
                picks.forEach((item,i)=>{
                    const row=node('article','jt34-scene'),meta=node('div','jt34-meta');
                    const where='第 '+item.id+' 层'+(item.mine?' · 我的发言':'');
                    meta.append(node('small','',pad(i+1)+'　'+where));
                    const match=target=>{
                        const p=target.querySelector(bodyText)?.children[item.i];
                        if(!ordinary(p)||wordsOf(p).text.slice(item.start,item.start+item.clip.length)!==item.clip)return;
                        return segmentOf(p,item.start,item.clip.length);
                    };
                    meta.append(action('记入档案',()=>{
                        const m=chat.querySelector(':scope>.mes[mesid="'+item.id+'"]');
                        const segment=m&&match(m);
                        if(!valid()||!segment||!same(ctx().chat[item.id],item)){status.textContent='原文已变化';return}
                        edit({at:item.id,stamp:item.stamp,segment,note:item.clip,topic:'event'});
                    }),action('去原文',()=>{
                        if(valid())recall.visit(item.id,{verify:m=>same(m,item),match,focusText:true});
                    }));
                    row.append(node('p','',item.clip+(item.more?'…':'')),meta);list.append(row);
                });
            }
            function step(){
                if(!valid())return;
                const t=performance.now();
                do{
                    const next=source.next();
                    if(next.done){paint();return}
                    if(next.value)items.push(next.value);
                }while(performance.now()-t<5);
                job=setTimeout(step,12);
            }
            step();return close;
        });
    }
    const tab=k=>['place','object','clue'].includes(k)?'clue':k==='event'?'event':'person';
    function edit(record={},back){
        const session=key(),at=journal.anchor(true);
        if(!ready()||!at){notify('先打开一段可阅读的聊天。');return}
        const id=record.at>=0?record.at:at.id,msg=ctx().chat[id];
        const ref={stamp:record.at>=0?record.stamp:stamp(msg),swipe:record.at<0?version(msg):record.swipe??version(msg)};
        if(!same(msg,ref)&&!record.uid){notify('原文已经变化，请重新选取。');return}
        pop.open('file',record.uid?'编辑档案':'记入故事档案',(main,end)=>{
            const name=field('名称，例如人物或线索',head(record.title||record.quote||''),72);
            const body=field('写下关系、约定或值得记住的细节…',record.note||'',1200,'textarea');
            const tags=node('div','jt34-tags'),hint=node('small','jt2-muted');
            const resolved=node('input');resolved.type='checkbox';resolved.checked=!!record.done;
            const label=node('label','jt34-check');label.append(resolved,'这条伏笔已经揭晓');
            let topic=record.topic||'person';
            function sync(){
                for(const b of tags.children)b.setAttribute('aria-pressed',String(topic===b.dataset.topic));
                label.hidden=topic!=='clue';
            }
            for(const [v,t] of topics){
                const b=action(t,()=>{topic=v;sync()},'jt2-chipbtn');b.dataset.topic=v;tags.append(b);
            }
            sync();main.append(tags,name,body,label);
            hint.textContent=record.at<0?'原楼层失效，将关联当前位置':'第 '+id+' 层 · 仅本机';
            if(back)end.append(action('返回',back));
            end.append(hint,action('保存',()=>{
                if(!ready()||session!==key()||!same(ctx().chat[id],ref)){hint.textContent='原回复已变化，请重新打开';return}
                try{
                    const file=journal.edit('archive',name.value,record.uid||null,id,{
                        protectedKey:record.auto?identity(record):record.protectedKey,note:body.value,topic,swipe:ref.swipe,done:resolved.checked,segment:record.at<0?at.segment:record.segment,
                        fraction:record.at<0?at.fraction:record.fraction
                    });
                    archive({active:file.uid,filter:tab(topic)});
                }catch(e){hint.textContent=e.message}
            },'jt2-filled'));
            return name.value?body:name;
        });
    }
    function archive({active='',filter='person',query=''}={}){
        if(!ready()){notify('打开一段聊天后，就可以整理故事档案。');return}
        const session=key();
        pop.open('archive','故事档案',(main,end,dispose)=>{
            const search=field('搜索名称和笔记',query,80),bar=node('div','jt34-tags');
            search.type='search';
            const list=node('div','jt34-archive'),info=node('small','jt2-muted'),more=action('再看一页',()=>{limit+=24;show()});
            let limit=24,rollback=null,timer=0;
            const undo=action('撤销',()=>{
                const ok=rollback?.();reset();show();if(!ok)info.textContent='无法撤销，请检查原条目';
            });
            undo.hidden=true;
            const add=action('新建',()=>edit({topic:filter},back),'jt2-filled','plus');
            const summary=node('div','jt36-index'),tip=node('small','jt2-muted');
            const update=action('整理设置',studio.advanced);
            summary.append(tip,update);
            main.append(summary,bar,search,list,more);end.append(info,undo,add);
            const valid=()=>ready()&&session===key();
            const back=()=>archive({active,filter,query:search.value});
            function reset(){clearTimeout(timer);rollback=null;undo.hidden=true}
            const unsubscribe=studio.subscribe(()=>{if(valid())show()});
            dispose(()=>{unsubscribe();reset()});
            for(const [v,t] of [['person','人物'],['event','剧情'],['clue','线索']]){
                const b=action(t,()=>{filter=v;active='';limit=24;show()},'jt2-chipbtn');
                b.dataset.topic=v;bar.append(b);
            }
            let lastView=null;
            function show(queryOnly=false){
                if(!valid())return;
                const q=search.value.trim().toLowerCase();
                if(!lastView||!queryOnly)lastView={v:studio.view(),manual:journal.resolveList('archive')};
                const {v,manual}=lastView;
                tip.textContent=(v.state.enabled?studio.status():'手动记录')+(v.latest!=null?' · 已读档案至 #'+v.latest:'')+(v.hidden?' · 后文已隐藏':'');
                const rows=[...manual,...v.records].filter(r=>tab(r.topic)===filter&&
                    (!q||[r.title,r.note].some(v=>String(v||'').toLowerCase().includes(q))))
                    .sort((a,b)=>filter==='event'?a.at-b.at:Number(!!a.done)-Number(!!b.done)||(b.updated||0)-(a.updated||0));
                for(const b of bar.children)b.setAttribute('aria-pressed',String(filter===b.dataset.topic));
                if(!rollback)info.textContent=rows.length+' 条 · 当前聊天';
                list.replaceChildren();
                more.hidden=rows.length<=limit;
                if(!rows.length)list.append(node('p','jt2-blank',q?'没有匹配的条目。':({person:'点「新建」记下人物与关系。划选姓名可以查看人物。',event:'点「新建」记录故事进展，按剧情顺序排列。',clue:'在这里收集地点、物件、约定与伏笔。'})[filter]));
                for(const r of rows.slice(0,limit)){
                    const row=node('details','jt34-file'),line=node('summary'),body=node('div','jt34-file-text');
                    row.open=active===r.uid;
                    row.addEventListener('toggle',()=>{if(row.open)active=r.uid});
                    const title=node('strong','',r.title);
                    if(r.note)title.append(node('small','jt36-intro',Array.from(r.note).slice(0,42).join('')));
                    line.append(node('span','',r.auto?'✦ '+topicName(r.topic):topicName(r.topic)),title,node('small','',r.done?'已揭晓':r.at<0?'待定位':'#'+r.at));
                    const actions=node('div','jt34-meta');
                    const go=action('原文',()=>{if(valid())recall.visit(r.at,{fraction:r.fraction,segment:r.segment,verify:m=>same(m,r),focusText:true})});
                    go.disabled=r.at<0||!same(ctx().chat[r.at],r);
                    const remove=action('删除',()=>{
                        if(!valid())return;
                        if(!remove.dataset.again){remove.dataset.again='yes';remove.textContent='确认删除';return}
                        reset();rollback=r.auto?studio.removeAuto(r):journal.remove('archive',r.uid);show();
                        if(!rollback)return;
                        info.textContent='已删除';undo.hidden=false;
                        timer=setTimeout(()=>{reset();if(valid())show()},8000);
                    });
                    actions.append(go,action('查前文',()=>recall.open({query:r.title})),
                        action('编辑',()=>edit(r,back)),remove);
                    if(r.note)body.append(node('p','',r.note));
                    if(r.topic==='clue')body.append(action(r.done?'标为待解':'标为已揭晓',()=>{
                        if(!valid()||!same(ctx().chat[r.at],r))return;
                        try{const saved=journal.edit('archive',r.title,r.uid,r.at,{...r,protectedKey:r.auto?identity(r):r.protectedKey,done:!r.done});active=saved.uid;show()}
                        catch(e){info.textContent=e.message}
                    },'jt2-chipbtn'));
                    body.append(actions);row.append(line,body);list.append(row);
                }
            }
            search.addEventListener('input',e=>{if(!e.isComposing){limit=24;show(true)}});
            show();return add;
        });
    }
    function person(name){
        if(!name||name.length>72||!ready())return;
        const manual=journal.resolveList('archive').find(r=>r.topic==='person'&&r.title===name);
        return manual||studio.view().records.find(r=>r.topic==='person'&&r.title===name);
    }
    function card(name){
        const r=person(name);if(!r)return;
        pop.open('profile',r.title,(main,end)=>{
            main.append(node('small','jt2-muted',r.auto?'人物 · AI 整理':'人物 · 我的档案'),node('p','',r.note||'还没有人物小记。'));
            const go=action('原文 #'+r.at,()=>recall.visit(r.at,{segment:r.segment,fraction:r.fraction,verify:m=>same(m,r),focusText:true}));
            if(r.at>=0&&same(ctx().chat[r.at],r))end.append(go);
            end.append(action('查看档案',()=>archive({active:r.uid}),'jt2-filled'));
        });
    }
    return {archive,edit,recap,person,card};
}
