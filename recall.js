import {byId,ctx,bookKey,stamp,readableTurn,generating} from './state.js';
import {earlierBoundary,blocks,bodyText,wordsOf,ordinary,segmentOf,version,historyText,signature} from './passage.js';
import {make,node,btn,icon} from './ui.js';
import {action,field} from './dialogs.js';
import {deferFrame,cancelWork} from './work.js';

// Only rendered text may enter the results. A raw message can include hidden
// prompts, conditional markup, alternate swipes and private card state.
const messageKey=m=>stamp(m)+'/'+version(m);
export function boundary(range,message){
    const root=message.querySelector(bodyText);
    const container=range?.startContainer;
    let p=container?.nodeType===1?container:container?.parentElement;
    while(p&&p!==root&&p.parentElement!==root)p=p.parentElement;
    if(!root||!p||p===root)return;
    const i=Array.prototype.indexOf.call(root.children,p);
    if(i<0)return;
    const start=ordinary(p)?wordsOf(p).offset(container,range.startOffset):0;
    return {i,at:Math.max(0,start)};
}

export function createRecall({prefs,listen,on,enabled,pop,journal,route,notify}){
    const chat=byId('chat');
    const key=()=>bookKey(prefs.scope,ctx());
    const ribbon=make('div','jt34-back',btn('back','返回查找前的位置',icon('reply',16)+'回到原处')+
        btn('dismiss','停在这里',icon('close',15),'jt2-icon'));
    const message=id=>chat.querySelector(':scope > .mes[mesid="'+Number(id)+'"]');
    let back=null,pending=0,watch=null;
    function place(){
        cancelWork(pending);pending=0;
        if(!back||!ribbon.isConnected)return;
        const box=chat.getBoundingClientRect(),v=window.visualViewport;
        let bottom=Math.min(box.bottom,(v?.offsetTop||0)+(v?.height||innerHeight));
        for(const id of ['jt2-foot','form_sheld','send_form','jt33-exits']){
            const el=byId(id);
            if(!el||el.hidden)continue;
            const b=el.getBoundingClientRect();
            if(b.width&&b.height&&b.top>box.top+60&&b.top<bottom)bottom=b.top;
        }
        const left=Math.max(box.left,v?.offsetLeft||0);
        const right=Math.min(box.right,(v?.offsetLeft||0)+(v?.width||innerWidth));
        ribbon.style.left=(left+right)/2+'px';
        ribbon.style.top=(bottom-12)+'px';
    }
    function queue(){if(back&&!pending)pending=deferFrame(place)}
    function clear(){
        if(['recall','history'].includes(pop.active()))pop.close();
        back=null;watch?.disconnect();watch=null;
        cancelWork(pending);pending=0;ribbon.remove();
    }
    function remember(here){
        if(!enabled()||here.key!==key())return;
        back=here;
        (byId('jt32-tools')||document.body).append(ribbon);
        if(!watch&&window.ResizeObserver){
            watch=new ResizeObserver(queue);
            for(const el of [chat,byId('jt2-foot'),byId('form_sheld')])if(el)watch.observe(el);
        }
        place();
    }
    listen(ribbon,'click',e=>{
        const id=e.target.closest('button')?.dataset.jt;
        if(!id||!back)return;
        e.stopPropagation();
        if(id==='dismiss'){clear();return}
        const ref=back;
        if(ref.key!==key()||ref.code!==messageKey(ctx().chat[ref.at.id])){
            clear();notify('原回复已变化，已取消返回。');return;
        }
        route('jump',{id:ref.at.id,opts:{...ref.at,verify:m=>messageKey(m)===ref.code,arrived:clear}});
    });
    for(const el of [window,window.visualViewport])listen(el,'resize',queue,{passive:true});
    for(const ev of ['CHAT_CHANGED','MESSAGE_DELETED','MESSAGE_SWIPED','MESSAGE_SWIPE_DELETED','MESSAGE_EDITED','MESSAGE_UPDATED'])on(ev,clear);
    on('GENERATION_STARTED',(type,options,dry)=>{if(!dry&&!['quiet','impersonate'].includes(type))clear()});
    function visit(id,opts){
        const at=journal.anchor(true);
        if(!at||!key()||generating())return;
        const here=back||{key:key(),at,code:messageKey(ctx().chat[at.id])};
        pop.close();
        route('jump',{id,opts:{...opts,arrived:()=>remember(here)}});
    }
    function history({id,target,options,restorePage}){
        const root=target.querySelector(bodyText);
        if(!root||!key()||!target.isConnected||generating())return false;
        const article=node('article','jt36-history');
        const inMarks=options.fromIndex==='marks';
        const title=options.display||options.title||'楼层 #'+id;
        let focus;
        for(const [i,p] of Array.from(root.children).entries()){
            const text=historyText(p,target);
            if(!text)continue;
            const heading=p.matches('h1,h2,h3,h4');
            if(heading&&text===options.title&&!article.childElementCount)continue;
            const line=node(heading?'h3':'p','',text);
            article.append(line);
            if(options.segment?.i===i&&(!options.segment.key||options.segment.key===signature(p)))focus=line;
            if(options.part!=null&&text===options.title)focus=line;
        }
        if(!article.childElementCount)return false;
        pop.open('history','历史回看',(main,end,dispose)=>{
            dispose(()=>deferFrame(()=>deferFrame(restorePage)));
            main.append(node('small','jt2-muted','#'+id+' · 仅在本地回看，保留隐藏状态'),
                node('h3','jt36-archive-title',title),article);
            if(options.fromIndex)end.append(action(inMarks?'返回书签':'返回目录',()=>{
                pop.close();route(inMarks?'marks':'toc',{fromPanel:true});
            }));
            end.append(action('回到原处',()=>{pop.close()},'jt2-filled'));
            deferFrame(()=>{
                if(!article.isConnected)return;
                restorePage();
                main.scrollTop=focus?Math.max(0,focus.getBoundingClientRect().top-main.getBoundingClientRect().top+main.scrollTop-30):0;
            });
        });
        return true;
    }
    function open(arg={}){
        const session=key(),home=journal.anchor(true);
        if(!session||!home||generating()||journal.state().busy){notify('打开一段聊天，等回复完成后再查前文。');return}
        const selected=Number.isSafeInteger(arg.at);
        const id=selected?arg.at:home.id;
        const cutoff=selected?arg.edge:earlierBoundary(chat,home);
        const code=messageKey(ctx().chat[id]);
        const here=back||{key:session,at:home,code:messageKey(ctx().chat[home.id])};
        const current=()=>enabled()&&key()===session&&ctx().chat[id]&&messageKey(ctx().chat[id])===code&&!generating();
        const initial=(selected?arg.quote:arg.query)||'';
        pop.open('recall','查前文',(main,end,dispose)=>{
            const query=field('输入人名、地点或一句话',initial.trim().slice(0,80),80);
            query.type='search';query.spellcheck=false;
            const hint=node('small','jt34-locator',selected?'只查选中文字之前的正文':'只查当前屏幕上方的正文');
            const info=node('small','jt2-muted'),list=node('div','jt34-results');
            info.setAttribute('role','status');
            const older=action('载入更早的正文',loadEarlier,'jt2-link');
            const next=action('更多结果',()=>page(),'jt2-link');
            main.append(query,hint,list,next,older);
            const file=action('记入档案',()=>{
                if(!valid()||!query.value.trim())return;
                route('new-file',selected?{...arg,title:query.value.trim()}:{title:query.value.trim()});
            });
            file.classList.add('jt34-file-action');
            end.append(info,file,action('继续阅读',pop.close,'jt2-filled'));
            let timer=0,closed=false,cursor=null,total=0,loading=false;
            const valid=()=>!closed&&current();
            dispose(()=>{closed=true;clearTimeout(timer);cursor=null});
            function visit(ref){
                if(!valid()||ref.code!==messageKey(ctx().chat[ref.id])){info.textContent='正文已变化，请重新选取';return}
                pop.close();
                route('jump',{id:ref.id,opts:{
                    verify:m=>ref.code===messageKey(m),focusText:true,
                    match:el=>{
                        const p=el.querySelector(bodyText)?.children[ref.i];
                        if(!ordinary(p)||wordsOf(p).text.slice(ref.at,ref.at+ref.word.length)!==ref.word)return;
                        return segmentOf(p,ref.at,ref.word.length);
                    },arrived:()=>remember(here)
                }});
            }
            function card(ref,text){
                const row=node('article','jt34-found');
                const meta=node('div','jt34-meta'),copy=node('p');
                const more=action('展开',()=>draw(!expanded),'jt2-link');
                const jump=action('去原文',()=>visit(ref),'jt2-link','right');
                meta.append(node('small','','第 '+ref.id+' 层'),more,jump);
                row.append(copy,meta);
                let expanded=false;
                function draw(wide){
                    expanded=wide;
                    const radius=wide?260:36,a=Math.max(0,ref.at-radius),b=ref.at+ref.word.length;
                    copy.replaceChildren((a?'…':'')+text.slice(a,ref.at),node('mark','',ref.word),
                        text.slice(b,b+radius)+(text.length>b+radius?'…':''));
                    more.textContent=wide?'收起':'展开';
                    more.setAttribute('aria-expanded',String(wide));
                    more.hidden=ref.at<=36&&text.length-b<=36;
                }
                draw(false);list.append(row);
            }
            function *search(q){
                let row=message(id);
                if(!row)return;
                while(row){
                    const n=Number(row.getAttribute('mesid')),m=ctx().chat[n];
                    if(row.matches('.mes[mesid]')&&n<=id&&readableTurn(m)&&row.getClientRects().length){
                        const root=row.querySelector(bodyText);
                        const max=n===id?(cutoff?.i??-1):Infinity;
                        for(let i=Math.min(max,(root?.children.length||0)-1);i>=0;i--){
                            const p=root.children[i];
                            yield null;
                            if(!p.matches(blocks)||!p.textContent.toLowerCase().includes(q)||!ordinary(p))continue;
                            let text=wordsOf(p).text;
                            if(n===id&&i===cutoff.i)text=text.slice(0,cutoff.at);
                            const source=text.toLowerCase();
                            for(let x=source.lastIndexOf(q);x>=0;x=source.lastIndexOf(q,x-1)){
                                const word=text.slice(x,x+q.length);
                                if(word.toLowerCase()===q)yield {ref:{id:n,code:messageKey(m),i,at:x,word},text};
                                if(!x)break;
                            }
                        }
                    }
                    yield null;row=row.previousElementSibling;
                }
            }
            function first(){return Number(chat.querySelector(':scope>.mes[mesid]')?.getAttribute('mesid'))||0}
            function page(){
                next.hidden=older.hidden=true;
                const pageEnd=total+12;
                const step=()=>{
                    if(!valid()||!cursor)return;
                    const start=performance.now();
                    while(total<pageEnd){
                        const item=cursor.next();
                        if(item.done){cursor=null;break}
                        if(item.value){card(item.value.ref,item.value.text);total++}
                        if(performance.now()-start>=5){timer=setTimeout(step,12);return}
                    }
                    info.textContent=total?'已找到 '+total+' 处':first()>0?'已载入的前文中未找到':'前文中未找到';
                    next.hidden=!cursor;older.hidden=!!cursor||!first();
                };
                step();
            }
            function run(){
                clearTimeout(timer);list.replaceChildren();total=0;
                next.hidden=older.hidden=true;main.scrollTop=0;
                const q=query.value.trim().toLowerCase();
                if(!q){info.textContent='仅在本机查找';return}
                if(loading||!valid())return;
                info.textContent='正在查找…';cursor=search(q);page();
            }
            async function loadEarlier(){
                if(!valid()||loading||!first())return;
                loading=true;older.hidden=true;info.textContent='正在载入更早的楼层…';
                const top=first();
                try{
                    const {showMoreMessages}=await import('/script.js');
                    if(!valid())return;
                    await showMoreMessages(Math.min(top,40));
                    if(!valid())return;
                    loading=false;
                    if(first()<top)run();else info.textContent='没有更多可读取的正文';
                }catch{
                    if(valid()){info.textContent='暂时无法载入前文';older.hidden=false}
                }finally{loading=false}
            }
            query.addEventListener('input',e=>{
                clearTimeout(timer);cursor=null;list.replaceChildren();next.hidden=older.hidden=true;
                if(!e.isComposing)timer=setTimeout(run,180);
            });
            query.addEventListener('keydown',e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();run();query.blur()}});
            run();
            return initial?'':query;
        });
    }
    return {open,clear,visit,history};
}
