import {byId,ctx,bookKey,stamp,locate,analyze,generating} from './state.js';
import {make,icon,btn} from './ui.js';

export function createFlow({prefs,listen,on,enabled,journal,surface,closePanel,notify}){
    const chat=byId('chat'),area=byId('send_textarea');
    const strip=make('div','jt2-flow','<span role="status"></span>'+
        btn('latch','锁定或跟随回复','锁定','jt2-link')+
        btn('head','从这条回复开头读','从头阅读','jt2-link')+
        btn('tail','跳到本段聊天末尾','跳至末尾','jt2-link')+
        btn('back','回到刚才的位置',icon('reply',15)+'返回原处','jt2-link')+
        btn('dismiss','收起提示',icon('close',15),'jt2-icon'));
    const tool=k=>strip.querySelector('[data-jt="'+k+'"]'),key=()=>bookKey('',ctx());
    let current='',trip=null,run=null,notice=null,gesture=0,drag=false,settling=0,release=0,cleanup=0,frame=0,finishJob=0,timer=0,shrink=0;
    const edge=()=>chat.scrollHeight-chat.clientHeight;
    const low=()=>edge()-chat.scrollTop<12;
    function paint(){
        const active=Boolean(run&&!run.done),done=Boolean(!active&&notice);
        const hiding=!(active||done||trip);
        if(hiding&&!strip.hidden&&strip.isConnected&&enabled()&&!journal.state().busy&&!low()){
            const top=chat.scrollTop,height=chat.clientHeight;
            cancelAnimationFrame(shrink);
            shrink=requestAnimationFrame(()=>{shrink=requestAnimationFrame(()=>{
                if(!enabled()||!strip.hidden||journal.state().busy||!strip.isConnected)return;
                const delta=chat.clientHeight-height;
                if(delta>0&&Math.abs(chat.scrollTop+delta-top)<1.5)chat.scrollTop=top;
            })});
        }
        if(strip.hidden!==hiding)strip.hidden=hiding;
        if(strip.hidden)return;
        let label=active?(run.held?'已锁定':'回复中')+' · '+Math.floor((performance.now()-run.start)/1000)+' 秒':
            done?notice.label:'正在回看';
        if(strip.firstChild.textContent!==label)strip.firstChild.textContent=label;
        tool('back').hidden=!trip;
        tool('latch').hidden=!active;
        tool('head').hidden=!done;
        tool('tail').hidden=!done||!!trip;
        tool('dismiss').hidden=active&&!trip;
        if(active){
            const b=tool('latch'),s=run.held?'跟随末尾':'锁定位置';
            if(b.textContent!==s)b.textContent=s;
            b.setAttribute('aria-pressed',String(run.held));
        }
    }
    function releaseLock(){
        clearTimeout(release);clearTimeout(finishJob);clearInterval(timer);
        cancelAnimationFrame(frame);frame=0;
        observer.disconnect();chat.classList.remove('jt2-held');run=null;
    }
    function reset(){
        releaseLock();clearTimeout(cleanup);current=key();gesture=settling=0;drag=false;trip=notice=null;paint();
    }
    function setHeld(held){
        if(!run)return;
        run.held=held;run.top=chat.scrollTop;
        chat.classList.toggle('jt2-held',held);paint();
    }
    function align(){
        frame=0;if(!run||!enabled()||run.key!==key()||journal.state().busy||performance.now()<settling)return;
        if(run.held){
            // The phone may gain a few pixels of visible text when its toolbar
            // becomes the generation strip. Keep that reachable point as the lock.
            const target=run.top=Math.max(0,Math.min(run.top,edge()));
            if(Math.abs(chat.scrollTop-target)>.8)chat.scrollTop=target;
        }else if(run.follow&&!low())chat.scrollTop=edge();
    }
    function schedule(){
        if(run&&!frame)frame=requestAnimationFrame(align);
    }
    // Observe only while a visible reply is being written. The host keeps its
    // own scroll preference. One correction per frame covers batched tokens.
    const observer=new MutationObserver(schedule);
    function start(type,options,dry){
        if(!enabled()||dry||['quiet','impersonate'].includes(type)||!key())return;
        if(run&&!run.done&&ctx().groupId!=null&&run.key===key())return;
        releaseLock();notice=null;clearTimeout(cleanup);
        const c=ctx(),mode=prefs.get().follow;
        const follow=mode==='follow'||mode==='smart'&&c.powerUserSettings?.auto_scroll_chat_to_bottom!==false;
        const held=mode==='hold'||mode==='smart'&&(!low()||!follow);
        current=key();gesture=settling=0;
        run={key:current,start:performance.now(),mode,follow,type,id:null,
            original:c.chat.at(-1)?.mes,previous:c.chat.length,done:false,held:false};
        setHeld(held);
        observer.observe(chat,{subtree:true,childList:true,characterData:true});
        timer=setInterval(()=>{if(run&&!run.done)paint()},1000);
        schedule();
    }
    function received(id,type){
        if(!run||run.key!==key()||type==='first_message'||!Number.isInteger(id))return;
        const m=ctx().chat[id];
        if(m&&!m.is_user&&!m.is_system)run.id=id;
    }
    function stop(stopped=false){
        if(!run||run.done)return;
        if(stopped)run.stopped=true;
        clearTimeout(finishJob);
        finishJob=setTimeout(()=>{
            if(!run||!enabled()||run.key!==key()){reset();return}
            const data=ctx().chat;
            const n=run.id??(data.length>run.previous||data.at(-1)?.mes!==run.original?data.length-1:-1);
            const msg=data[n];
            const time=Math.max(.1,(performance.now()-run.start)/1000);
            run.done=true;clearInterval(timer);
            if(!run.stopped&&prefs.get().finish&&msg&&!msg.is_user&&!msg.is_system&&msg.mes&&msg.mes!=='...'){
                const v=run.type==='continue'&&run.original&&msg.mes.startsWith(run.original)?{...msg,mes:msg.mes.slice(run.original.length)}:msg;
                const words=analyze(v,n).words;
                notice={id:n,stamp:stamp(msg),label:'约 '+words+' 字 · '+time.toFixed(1)+' 秒'};
                cleanup=setTimeout(()=>{notice=null;paint()},22000);
            }
            paint();schedule();
            release=setTimeout(releaseLock,420);
        },90);
    }
    function intent(e){
        if(!run||run.mode==='follow')return;
        if(e.type==='keydown'&&(!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)||
            e.target.closest?.('input,textarea,button,[contenteditable]')))return;
        if(e.type==='pointerdown')drag=true;
        gesture=performance.now()+500;
        if(e.deltaY<0||e.key==='PageUp'||e.key==='ArrowUp'||e.key==='Home')setHeld(true);
    }
    for(const ev of ['wheel','pointerdown','touchstart','touchmove'])listen(chat,ev,intent,{passive:true});
    for(const ev of ['pointerup','pointercancel','touchend'])listen(document,ev,()=>{if(drag){drag=false;gesture=performance.now()+500}},{passive:true});
    listen(document,'keydown',intent);
    listen(chat,'scroll',()=>{
        if(!run||!enabled()||journal.state().busy||performance.now()<settling)return;
        if(run.mode!=='follow'&&(drag||performance.now()<gesture)){
            const atEnd=low();
            if(!atEnd||!run.held){run.top=chat.scrollTop;if(!atEnd&&!run.held)setHeld(true)}
            else if(run.mode==='smart'&&chat.scrollTop<=run.top+4){setHeld(false)}
        }
        if(run.held||run.follow)schedule();
    },{passive:true});
    function remember(){
        if(trip||!enabled()||!journal.state().available||!key())return;
        const at=journal.anchor(true);if(!at)return;
        trip={...at,stamp:stamp(ctx().chat[at.id]),key:key(),caret:[area.selectionStart,area.selectionEnd],
            draft:area.value,writing:document.activeElement===area||surface.peek};
        paint();
    }
    async function back(){
        const ref=trip;if(!ref)return;
        const n=ref.key===key()?locate(ctx().chat,ref):-1;
        if(n<0){trip=null;paint();notify('原来的楼层已变动。');return}
        closePanel();trip=null;paint();settling=performance.now()+220;
        if(ref.writing&&surface.focused)surface.showForm(true);
        if(area.value===ref.draft){
            if(ref.writing)area.focus({preventScroll:true});
            area.setSelectionRange(...ref.caret);
        }
        if(!await journal.jump(n,{...ref,resume:true})){if(ref.key===key())trip=ref;paint()}
        if(run)setHeld(!ref.end);settling=0;
    }
    async function review(){
        if(trip){await back();return}
        if(!journal.state().available){notify('当前没有可以回看的对话。');return}
        remember();if(!trip)return;
        const from=trip.end?ctx().chat.length-1:trip.id;
        const prev=Math.max(0,from-1);
        const own=trip;
        closePanel();area.blur();if(surface.focused)surface.showForm(false);
        settling=performance.now()+220;
        if(!await journal.jump(prev)){if(trip===own)trip=null;paint()}
        if(run)setHeld(true);settling=0;
    }
    listen(strip,'click',e=>{
        const id=e.target.closest('button')?.dataset.jt;if(!id)return;
        e.stopPropagation();journal.pause();
        if(id==='latch'&&run){
            run.mode='smart';run.follow=true;gesture=0;
            setHeld(!run.held);schedule();return;
        }
        if(id==='back'){void back();return}
        if(id==='dismiss'){trip=notice=null;paint();return}
        if(!notice)return;
        const ref=notice;notice=null;paint();releaseLock();
        const n=id==='tail'?ctx().chat.length-1:locate(ctx().chat,ref);
        if(n>=0)void journal.jump(n,{end:id==='tail'});
        else notify('这条回复已变动。');
    });
    on('GENERATION_STARTED',start);
    on('MESSAGE_RECEIVED',received);on('CHARACTER_MESSAGE_RENDERED',received);
    on('GENERATION_ENDED',()=>stop(false));on('GENERATION_STOPPED',()=>stop(true));
    on('MESSAGE_DELETED',()=>{notice=null;paint()});
    return {
        mount(){strip.hidden=true;chat.after(strip);reset()},
        sync(){if(current!==key())reset();if(!prefs.get().finish&&notice){notice=null;paint()}},
        clear(){reset();cancelAnimationFrame(shrink);strip.remove()},review,remember,
        clearTrip(){trip=null;paint()}
    };
}
