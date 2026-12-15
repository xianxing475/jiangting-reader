import {byId,ctx,bookKey,stamp,locate,analyze,clamp,read,write,forget,hash,generating} from './state.js';

const frame=()=>new Promise(done=>requestAnimationFrame(done));
const limit=n=>Math.max(0,Math.min(1,Number(n)||0));
const two=n=>String(n).padStart(2,'0');
export const elapsed=t=>t>=3600?Math.floor(t/3600)+' 时 '+two(Math.floor(t/60)%60)+' 分':Math.floor(t/60)+' 分 '+two(Math.floor(t)%60)+' 秒';
const empty=()=>({marks:[],chapters:[],cursors:[],position:null,seconds:0,seen:0});
function getBook(key){
    const v=key?read(key):null;
    if(!v)return empty();
    const rows=x=>Array.isArray(x)?x.filter(r=>r&&Number.isSafeInteger(r.id)&&r.id>=0&&typeof r.title==='string'&&typeof r.uid==='string').slice(0,1000):[];
    return {
        marks:rows(v.marks),chapters:rows(v.chapters),
        cursors:Array.isArray(v.cursors)?v.cursors.filter(s=>s&&typeof s.code==='string'&&Number.isFinite(s.fraction)).slice(0,8):[],
        position:v.position&&Number.isInteger(v.position.id)?v.position:null,
        seconds:Number.isFinite(v.seconds)?Math.max(0,v.seconds):0,
        seen:Number(v.seen)||0
    };
}
export function journal({prefs,listen,on,notify,refresh,paint,enabled,speed,showPlayer}){
    const chat=byId('chat');
    let book=empty(),key='',count=0,words=0,headings=[],measurements=[];
    let position={id:0,fraction:0,end:false,ratio:0}, restore=null;
    let tick=0,indexJob=0,recordJob=0,autoId=0,progressJob=0,arrival=0,saveJob=0;
    let busy=false,dirty=false,destroyed=false,canRecord=false,touched=0,time=performance.now(),idle=time;
    let epoch=0,jumpToken=0,blocked=false,scrollTarget=0,previousTime=0;
    let paused=false,lastProgress=0,lastCheck=0,lastRecord=0,originalShift='',smooth=false;
    const item=id=>chat.querySelector(':scope > .mes[mesid="'+Number(id)+'"]');
    const available=()=>Boolean(enabled()&&key&&ctx().chat?.length);
    const getKey=()=>bookKey(prefs.scope,ctx());
    const state=()=>({book,count,words,position,headings,busy,paused,auto:Boolean(autoId),available:available(),restore});
    function flush(force=false){
        if(!key||(!dirty&&!force))return true;
        const ok=write(key,book);
        if(!ok&&!blocked)notify('浏览器空间不足，暂时无法保存阅读进度。');
        blocked=!ok;
        dirty=!ok;return ok;
    }
    function queueWrite(){
        dirty=true;
        clearTimeout(saveJob);
        saveJob=setTimeout(()=>flush(),410);
    }
    function resolveList(collection){
        const messages=ctx().chat||[];
        return book[collection].map(r=>({...r,at:locate(messages,r)})).sort((a,b)=>(a.at<0?Infinity:a.at)-(b.at<0?Infinity:b.at)||a.fraction-b.fraction);
    }
    function titles(){
        const custom=resolveList('chapters');
        const overrides=new Set(custom.filter(r=>r.at>=0).map(r=>r.at));
        return [...headings.filter(r=>!overrides.has(r.id)).map(r=>({...r,at:r.id})),...custom].sort((a,b)=>(a.at<0?Infinity:a.at)-(b.at<0?Infinity:b.at)||(a.part||0)-(b.part||0));
    }
    function edit(type,title,uid=null,requested=position.id,extra=null){
        if(!available()||key!==getKey())throw Error('打开一段聊天后就能保存。');
        const data=ctx().chat,idx=Number(requested);
        if(!Number.isInteger(idx)||!data[idx])throw Error('请输入 0 至 '+(data.length-1)+' 之间的楼层号。');
        const list=book[type];
        const label=title.trim().slice(0,72);
        if(!label)throw Error('请填写名称。');
        const here=anchor(true)||position,isHere=idx===here.id;
        const prev=list.find(r=>r.uid===uid);
        if(!prev&&list.length>=1000)throw Error('这段聊天的收藏已达上限。');
        if(type==='chapters'&&list.some(r=>r.uid!==uid&&locate(data,r)===idx))throw Error('这层已有自定章名，可以直接编辑。');
        const ref=prev&&locate(data,prev)===idx?prev:type==='marks'&&isHere?here:null;
        const record={uid:prev?.uid||hash(Date.now()+'-'+Math.random()),id:idx,title:label,stamp:stamp(data[idx]),
            fraction:ref?.fraction||0,segment:ref?.segment};
        if(type==='marks'&&(extra?.quote||prev?.quote)){
            const copy=extra||prev;
            record.quote=String(copy.quote).slice(0,4000);record.note=String(copy.note||'').slice(0,1200);
            if(extra?.segment)record.segment=extra.segment;
            if(Number.isFinite(extra?.fraction))record.fraction=limit(extra.fraction);
        }
        const old=list.slice();
        if(prev)list.splice(list.indexOf(prev),1,record);else list.push(record);
        if(!flush(true)){book[type]=old;throw Error('这次保存没有成功。')}
        refresh('saved');return record;
    }
    function remove(type,uid){
        const list=book[type],entry=list.find(r=>r.uid===uid);
        if(!entry)return;
        book[type]=list.filter(r=>r!==entry);
        if(!flush(true))book[type]=list;
        refresh('saved');
    }
    // Use cached row metadata. Work in short batches when a long chat is first opened.
    function index(force=false){
        clearTimeout(indexJob);
        const version=++epoch;
        if(!enabled()||!key||key!==getKey())return;
        const messages=ctx().chat, rows=[],allowCache=!force,scanCount=messages.length;
        count=scanCount;let i=0,characters=0;
        const fresh=[];
        const step=()=>{
            if(version!==epoch||destroyed||!enabled())return;
            const start=performance.now();
            for(;i<scanCount;i++){
                const m=messages[i];
                const before=allowCache&&measurements[i];
                const item=before&&before.node===m&&before.source===m?.mes&&before.system===m?.is_system?
                   before:{...analyze(m,i),node:m,source:m?.mes,system:m?.is_system};
                fresh.push(item);characters+=item.words;
                if(item.titles.length)rows.push(...item.titles);
                if((i&15)===15&&performance.now()-start>=6){i++;indexJob=setTimeout(step,12);return}
            }
            if(key!==getKey()||destroyed||version!==epoch)return;
            words=characters;headings=rows;measurements=fresh;refresh('indexed');progress(false);
        };
        step();
    }
    // Find the first readable floor without forcing layout for every message.
    const sections='.mes_text > :is(h1,h2,h3,h4,p,blockquote,ul,ol):not([class],[style])';
    const signature=el=>hash(el.tagName+'#'+el.textContent.trim().slice(0,80));
    function selectedAt(message,el){
        const p=el.closest(sections),r=message.getBoundingClientRect();
        if(!p||!message.contains(p))return {fraction:0};
        const i=Array.prototype.indexOf.call(p.parentElement.children,p);
        return {fraction:limit((p.getBoundingClientRect().top-r.top)/Math.max(1,r.height)),segment:{i,key:signature(p),offset:0}};
    }
    function segmentAt(message,y){
        const text=message.querySelector(':scope > .mes_block > .mes_text');
        if(!text||!text.children.length)return;
        const children=text.children;
        let lo=0,hi=children.length;
        while(lo<hi){
            const mid=(lo+hi)>>1;
            if(children[mid].getBoundingClientRect().bottom<y)lo=mid+1;else hi=mid;
        }
        const node=children[lo];
        if(!node?.matches(sections))return;
        const rect=node.getBoundingClientRect();
        if(rect.height<1||rect.top>y+50)return;
        return {i:lo,key:signature(node),offset:Math.max(-5,Math.min(1,(y-rect.top)/rect.height))};
    }
    function segmentTarget(message,part){
        if(!part||!Number.isInteger(part.i)||!Number.isFinite(part.offset))return;
        const text=message.querySelector(':scope > .mes_block > .mes_text');
        const node=text?.children[part.i];
        if(node?.matches(sections)&&part.key===signature(node))return node;
        if(text)for(const candidate of text.querySelectorAll(':scope > :is(h1,h2,h3,h4,p,blockquote,ul,ol):not([class],[style])')){
            if(part.key===signature(candidate))return candidate;
        }
    }
    function anchor(detail=false){
        if(!key||!count)return null;
        const r=chat.getBoundingClientRect();
        if(r.width<1||r.height<1)return null;
        const end=chat.scrollHeight>chat.clientHeight+4&&chat.scrollHeight-chat.scrollTop-chat.clientHeight<3;
        let node;
        const line=Math.min(38,r.height*.15);
        for(const x of [.38,.6,.16]){
            const elt=document.elementFromPoint(r.left+r.width*x,r.top+line);
            node=elt?.closest('#chat > .mes[mesid]');
            if(node)break;
        }
        if(!node){
            // The narrow-screen drawer can cover the probe point.
            const children=chat.children;
            let lo=0,hi=children.length;
            while(lo<hi){
                const mid=(lo+hi)>>1;
                if(children[mid].getBoundingClientRect().bottom<=r.top+line)lo=mid+1;
                else hi=mid;
            }
            node=children[lo];
            if(!node?.matches('.mes[mesid]'))node=chat.querySelector(':scope > .mes[mesid]');
        }
        if(!node)return null;
        const b=node.getBoundingClientRect(),id=Number(node.getAttribute('mesid'));
        if(!Number.isInteger(id)||id<0||id>=count)return null;
        const fraction=limit((r.top-b.top)/Math.max(1,b.height));
        const fit=chat.scrollHeight<=chat.clientHeight+3;
        const ratio=end||fit?1:limit((id+fraction)/Math.max(count,1));
        const segment=detail&&fraction>0&&!end?segmentAt(node,r.top):undefined;
        return {id,fraction,end,ratio,segment};
    }
    // One small cursor per reply version. Only store hashes, segment offsets
    // and fractions. Never displace a mid-reply cursor by visiting the end.
    function replyCode(m){
        return hash([stamp(m),m.swipe_id??0,String(m.mes||'').slice(0,112)].join('|'));
    }
    function keepCursor(here){
        if(!prefs.get().resume||!here||here.end||here.fraction<.008||here.fraction>=.985)return;
        const msg=ctx().chat[here.id];
        if(!msg||msg.is_user||msg.is_system||msg.extra?.isSmallSys)return;
        const el=item(here.id);
        if(!el||el.offsetHeight<chat.clientHeight+36)return;
        const code=replyCode(msg);
        book.cursors=[{code,fraction:here.fraction,segment:here.segment},...book.cursors.filter(v=>v.code!==code)].slice(0,8);
        queueWrite();
    }
    function longReply(id){
        if(!available()||key!==getKey())return null;
        const rows=ctx().chat;
        if(id==null){
            id=rows.length-1;
            while(id>=0&&(rows[id]?.is_user||rows[id]?.is_system||rows[id]?.extra?.isSmallSys))id--;
        }
        const m=rows[id],el=id>=0&&item(id);
        if(!el||!m||m.is_user||m.is_system||el.offsetHeight<chat.clientHeight+36)return null;
        const code=replyCode(m);
        const cursor=prefs.get().resume?book.cursors.find(r=>r.code===code):null;
        return {id,code,cursor};
    }
    function record(){
        if(!canRecord||busy||!key||key!==getKey()||!available()||restore||generating())return;
        const current=anchor(true);
        if(!current)return;
        book.position={...current,stamp:stamp(ctx().chat[current.id])};
        keepCursor(current);
        queueWrite();
    }
    function progress(save=true){
        if(!enabled()||destroyed)return;
        position=anchor()||{id:0,fraction:0,ratio:0,end:false};
        paint(state());
        if(save&&canRecord&&!busy&&key){
            clearTimeout(recordJob);recordJob=setTimeout(record,330);
        }
    }
    function queueProgress(){
        if(autoId||progressJob)return;
        progressJob=requestAnimationFrame(()=>{progressJob=0;if(!autoId)progress()});
    }
    function pause(remember=false){
        if(!autoId)return;
        paused=remember===true;
        cancelAnimationFrame(autoId);autoId=0;
        if(smooth)chat.style.translate=originalShift;
        chat.classList.remove('jt2-rolling');
        if(enabled()&&!destroyed)progress();
    }
    function auto(){
        if(autoId){pause();return false}
        if(!available()){notify('先打开一段聊天。');return false}
        if(generating()||busy){notify('请等待当前回复或跳转完成。');return false}
        if(chat.scrollTop+chat.clientHeight>=chat.scrollHeight-2){notify('已到末尾。');return false}
        paused=false;previousTime=lastProgress=lastCheck=0;scrollTarget=chat.scrollTop;lastRecord=performance.now();
        originalShift=chat.style.translate;
        smooth='translate' in chat.style&&getComputedStyle(chat).translate==='none';
        if(smooth)chat.classList.add('jt2-rolling');
        // Native scrollTop is rounded by the browser. Compensate only the measured
        // fractional remainder, keeping DOM positions, selection and scroll events native.
        let lastTop=scrollTarget,limit=chat.scrollHeight-chat.clientHeight;
        const move=t=>{
            if(!enabled()||document.hidden||busy||destroyed){pause();return}
            if(t-lastCheck>=220||!lastCheck){
                lastCheck=t;
                if(generating()||key!==getKey()||document.querySelector('dialog[open]')){pause();return}
                limit=chat.scrollHeight-chat.clientHeight;
            }
            const now=chat.scrollTop;
            if(Math.abs(now-lastTop)>1)scrollTarget=now;
            if(previousTime)scrollTarget+=Math.min(44,Math.max(0,t-previousTime))*speed()/1000;
            previousTime=t;
            if(scrollTarget>=limit-.1){
                limit=chat.scrollHeight-chat.clientHeight;
                if(scrollTarget>=limit-.1){chat.scrollTop=limit;pause();return}
            }
            if(t-lastProgress>=140){
                lastProgress=t;progress(false);
                if(t-lastRecord>10000){lastRecord=t;record()}
            }
            if(Math.abs(scrollTarget-now)>=.5){chat.scrollTop=scrollTarget;lastTop=chat.scrollTop}
            else lastTop=now;
            if(smooth)chat.style.translate='0 '+(lastTop-scrollTarget).toFixed(4)+'px';
            autoId=requestAnimationFrame(move);
        };
        autoId=requestAnimationFrame(move);paint(state());return true;
    }
    function settle(request,block=0){
        if(!request||!key||!enabled())return;
        if(request.end){chat.scrollTop=chat.scrollHeight;return}
        const n=item(request.id);
        if(!n)return;
        const part=segmentTarget(n,request.segment);
        const rect=(part||n).getBoundingClientRect(), box=chat.getBoundingClientRect();
        const fraction=part?clamp(request.segment.offset,-5,1):limit(request.fraction);
        chat.scrollTop+=rect.top-box.top+rect.height*fraction-block;
    }
    async function jump(id,options={}){
        if(!available()||key!==getKey())return false;
        id=Number(id);
        if(!Number.isSafeInteger(id)||!ctx().chat[id]){notify('该楼层已不存在，请重新定位。');return false}
        if(!busy&&canRecord&&!options.resume&&!restore&&!generating())keepCursor(anchor(true));
        paused=false;pause();
        const ticket=++jumpToken;
        const current=()=>!destroyed&&ticket===jumpToken&&enabled()&&key&&key===getKey();
        busy=true;paint(state());
        try{
            if(!item(id)){
                const {showMoreMessages}=await import('/script.js');
                if(!current())return false;
                let left=Number(chat.querySelector(':scope > .mes[mesid]')?.getAttribute('mesid')??count)-id;
                if(left>500&&!options.confirmed){
                    notify('需载入较多历史消息，请在目录中确认跳转。');
                    refresh('large',{id,options,left});return false;
                }
                while(left>0&&!item(id)&&current()){
                    const n=Math.min(left,45);
                    await showMoreMessages(n);left-=n;
                    if(!current())return false;
                    await frame();
                }
            }
            if(!current())return false;
            const target=item(id);
            if(!target){notify('没有找到该楼层。');return false}
            if(target.getAttribute('is_user')==='true')showPlayer(target);
            // The host adjusts scrollTop in ResizeObserver if the composer or the
            // status strip just changed height. Let it finish before positioning.
            await frame();if(!current())return false;
            await frame();if(!current())return false;
            const scroll=()=>{
                const part=options.part;
                let head=null;
                if(Number.isInteger(part)){
                   const els=Array.from(target.querySelectorAll('.mes_text > :is(h1,h2,h3,h4,p)'));
                   const match=options.title?.trim();
                   head=els.find(el=>el.textContent.trim()===match||el.textContent.trim().split('\n')[0]===match)||
                      els.filter(e=>e.matches('h1,h2,h3,h4'))[part]||null;
                }
                if(head){
                   chat.scrollTop+=head.getBoundingClientRect().top-chat.getBoundingClientRect().top-25;
                }else settle({...options,id},options.fraction?0:6);
            };
            scroll();
            if(options.resume){
                const before=touched;
                await new Promise(ok=>setTimeout(ok,95));
                if(before===touched&&current())scroll();
            }
            if(!current())return false;
            restore=null;canRecord=true;
            if(!options.resume&&!options.end){
                target.classList.add('jt2-arrived');setTimeout(()=>target.classList.remove('jt2-arrived'),980);
            }
            return true;
        }catch(e){
            if(current())notify('这次定位没有完成，可稍后重试。');
            return false;
        }finally{
            if(ticket===jumpToken){busy=false;progress();refresh('jump')}
        }
    }
    function start(){
        if(!enabled()||destroyed)return;
        const next=getKey();
        if(next===key&&next){
            index();queueProgress();return;
        }
        leave();
        key=next;book=getBook(key);time=idle=performance.now();
        blocked=false;position={id:0,fraction:0,end:false,ratio:0};
        if(!key){refresh('change');paint(state());return}
        book.seen=Date.now();dirty=true;
        if(prefs.get().resume&&book.position&&!book.position.end&&book.position.ratio<.995){
            const n=locate(ctx().chat,book.position);
            if(n>=0)restore={...book.position,id:n};
        }
        index(true);refresh('change');progress(false);
        const when=touched,version=jumpToken;
        arrival=setTimeout(async()=>{
            if(!enabled()||destroyed||key!==getKey()||version!==jumpToken)return;
            canRecord=true;
            const wanted=restore;
            if(wanted&&prefs.get().resume&&touched===when&&!generating()){
                if(item(wanted.id))await jump(wanted.id,{...wanted,resume:true});
                else refresh('resume',wanted);
            }else if(!wanted)progress(false);
        },780);
    }
    function ignoreRestore(){restore=null;canRecord=true;record();paint(state())}
    function leave(){
        paused=false;pause();epoch++;jumpToken++;busy=false;
        clearTimeout(indexJob);clearTimeout(recordJob);clearTimeout(arrival);clearTimeout(saveJob);
        cancelAnimationFrame(progressJob);progressJob=0;
        flush();book=empty();key='';words=count=0;measurements=[];headings=[];restore=null;canRecord=false;
    }
    function event(){
        if(!enabled())return;
        if(getKey()!==key){start();return}
        clearTimeout(indexJob);epoch++;
        indexJob=setTimeout(()=>index(),180);queueProgress()
    }
    for(const name of ['MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_SWIPE_DELETED','GENERATION_ENDED','GENERATION_STOPPED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED'])on(name,event);
    on('CHAT_CHANGED',start);
    on('MORE_MESSAGES_LOADED',queueProgress);
    on('GENERATION_STARTED',(type,options,dry)=>{if(!dry&&type!=='quiet'){paused=false;pause();restore=null}});
    on('CHAT_RENAMED',dataEvent=>{
        const before=dataEvent?.oldFileName?.replace(/\.jsonl$/i,''),after=dataEvent?.newFileName?.replace(/\.jsonl$/i,'');
        if(typeof before!=='string'||typeof after!=='string')return;
        const c=id=>({groupId:dataEvent.groupId,characterId:0,characters:[{avatar:dataEvent.avatarId}],chatId:id});
        const oldKey=bookKey(prefs.scope,c(before)),nextKey=bookKey(prefs.scope,c(after));
        if(!oldKey||!nextKey||oldKey===nextKey)return;
        const data=oldKey===key?book:read(oldKey);
        const dest=key===nextKey?book:read(nextKey);
        if(data&&!dest?.position&&!dest?.chapters?.length&&!dest?.marks?.length&&write(nextKey,data)){
            if(key===oldKey)key=nextKey;
            if(key===nextKey){book=getBook(nextKey);refresh('change')}
            forget(oldKey);
        }
    });
    listen(chat,'scroll',queueProgress,{passive:true});
    function interrupt(){
        idle=performance.now();touched++;pause(true);
        if(busy){jumpToken++;busy=false;paint(state())}
    }
    for(const n of ['pointerdown','wheel','touchstart'])listen(chat,n,interrupt,{passive:true});
    listen(document,'keydown',e=>{if(enabled()){idle=performance.now();if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))interrupt()}});
    listen(document,'pointerdown',()=>{idle=performance.now()},{passive:true});
    listen(window,'resize',queueProgress);
    listen(document,'focusin',e=>{if(autoId&&e.target.closest('textarea,[contenteditable=true]'))pause(true)});
    listen(document,'toggle',e=>{if(autoId&&e.target.matches?.('dialog[open]'))pause()},{capture:true});
    listen(document,'visibilitychange',()=>{time=idle=performance.now();if(document.hidden){pause(true);record();flush()}});
    listen(window,'pagehide',()=>{pause();record();flush()});
    tick=setInterval(()=>{
        const t=performance.now(),dt=t-time;time=t;
        if(!enabled()||!key||document.hidden||(!autoId&&t-idle>120000)||dt>9000||key!==getKey())return;
        book.seconds+=dt/1000;dirty=true;
        if(Math.floor(book.seconds)%15===0)flush();
        paint(state());
    },1000);
    return {state,edit,remove,resolveList,titles,progress,anchor,selectedAt,settle,start,leave,auto,pause,jump,index,ignoreRestore,flush,record,keepCursor,longReply,
       destroy(){record();destroyed=true;clearInterval(tick);leave()}
    }
}
