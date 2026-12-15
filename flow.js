import {byId,ctx,bookKey,stamp,locate,analyze} from './state.js';
import {make,icon,btn} from './ui.js';

export function createFlow({prefs,listen,on,enabled,journal,surface,closePanel,notify}){
    const chat=byId('chat'),area=byId('send_textarea');
    const strip=make('div','jt2-flow','<span role="status"></span>'+
        btn('head','从这条回复开头读','从头阅读','jt2-link')+
        btn('again','接着上次的位置阅读','接着读','jt2-link')+
        btn('tail','跳到本段聊天末尾','跳至末尾','jt2-link')+
        btn('back','回到刚才的位置',icon('reply',15)+'返回原处','jt2-link')+
        btn('dismiss','收起提示',icon('close',15),'jt2-icon'));
    const tool=k=>strip.querySelector('[data-jt="'+k+'"]'),key=()=>bookKey('',ctx());
    let current='',trip=null,run=null,notice=null,cleanup=0,finishJob=0;
    // This strip is only for explicit review and completed replies.
    // No stream observer, scroll listener or position corrections.
    function paint(){
        const done=Boolean(notice);
        const hiding=!(done||trip);
        if(!hiding&&strip.hidden){
            // A notice arriving while the reader is in history must not resize
            // the host scrollport. Reserve its space at the end of the document.
            strip.classList.toggle('jt2-overlay',chat.scrollHeight-chat.clientHeight-chat.scrollTop>5);
        }
        if(strip.hidden!==hiding){
            strip.hidden=hiding;
            chat.parentElement.classList.toggle('jt2-note-overlay',!hiding&&strip.classList.contains('jt2-overlay'));
        }
        if(hiding)return;
        const label=done?notice.label:'正在回看';
        if(strip.firstChild.textContent!==label)strip.firstChild.textContent=label;
        tool('back').hidden=!trip;
        tool('head').hidden=!done;
        tool('again').hidden=!done||!notice?.cursor||!!trip;
        strip.classList.toggle('jt2-has-cursor',!tool('again').hidden);
        tool('tail').hidden=!done||!!trip;
    }
    function reset(){
        clearTimeout(finishJob);clearTimeout(cleanup);
        current=key();run=trip=notice=null;paint();
    }
    function start(type,options,dry){
        if(!enabled()||dry||['quiet','impersonate'].includes(type)||!key())return;
        if(run&&!run.ending&&ctx().groupId!=null&&run.key===key())return;
        clearTimeout(finishJob);clearTimeout(cleanup);notice=null;
        const c=ctx();
        current=key();
        run={key:current,start:performance.now(),type,id:null,
            original:c.chat.at(-1)?.mes,previous:c.chat.length};
        paint();
    }
    function received(id,type){
        if(!run||run.key!==key()||type==='first_message'||!Number.isInteger(id))return;
        const m=ctx().chat[id];
        if(m&&!m.is_user&&!m.is_system)run.id=id;
    }
    function stop(stopped=false){
        if(!run)return;
        run.ending=true;
        if(stopped)run.stopped=true;
        clearTimeout(finishJob);
        finishJob=setTimeout(()=>{
            if(!run||!enabled()||run.key!==key()){reset();return}
            const data=ctx().chat;
            const n=run.id??(data.length>run.previous||data.at(-1)?.mes!==run.original?data.length-1:-1);
            const msg=data[n];
            const time=Math.max(.1,(performance.now()-run.start)/1000);
            if(!run.stopped&&prefs.get().finish&&msg&&!msg.is_user&&!msg.is_system&&msg.mes&&msg.mes!=='...'){
                const v=run.type==='continue'&&run.original&&msg.mes.startsWith(run.original)?{...msg,mes:msg.mes.slice(run.original.length)}:msg;
                const words=analyze(v,n).words;
                journal.keepCursor(journal.anchor(true));
                const long=journal.longReply(n);
                notice={id:n,stamp:stamp(msg),code:long?.code,cursor:long?.cursor,label:'约 '+words+' 字 · '+time.toFixed(1)+' 秒'};
                cleanup=setTimeout(()=>{notice=null;paint()},22000);
            }
            run=null;paint();
        },90);
    }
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
        closePanel();trip=null;paint();
        if(ref.writing&&surface.focused)surface.showForm(true);
        if(area.value===ref.draft){
            if(ref.writing)area.focus({preventScroll:true});
            area.setSelectionRange(...ref.caret);
        }
        if(!await journal.jump(n,{...ref,resume:true})){if(ref.key===key())trip=ref;paint()}
    }
    async function review(){
        if(trip){await back();return}
        if(!journal.state().available){notify('当前没有可以回看的对话。');return}
        remember();if(!trip)return;
        const from=trip.end?ctx().chat.length-1:trip.id;
        const prev=Math.max(0,from-1);
        const own=trip;
        closePanel();area.blur();if(surface.focused)surface.showForm(false);
        if(!await journal.jump(prev)){if(trip===own)trip=null;paint()}
    }
    listen(strip,'click',e=>{
        const id=e.target.closest('button')?.dataset.jt;if(!id)return;
        e.stopPropagation();journal.pause();
        if(id==='back'){void back();return}
        if(id==='dismiss'){trip=notice=null;paint();return}
        if(!notice)return;
        const ref=notice;notice=null;clearTimeout(cleanup);paint();
        const n=id==='tail'?ctx().chat.length-1:locate(ctx().chat,ref);
        if(id==='again'){
            const reply=journal.longReply(n);
            if(!reply||!ref.cursor||!prefs.get().resume||reply.code!==ref.code){notify('回复版本已变动，暂时无法接读。');return}
            void journal.jump(n,{...ref.cursor,resume:true});return;
        }
        if(n>=0)void journal.jump(n,{end:id==='tail'});
        else notify('这条回复已变动。');
    });
    on('GENERATION_STARTED',start);
    on('MESSAGE_RECEIVED',received);on('CHARACTER_MESSAGE_RENDERED',received);
    on('GENERATION_ENDED',()=>stop(false));on('GENERATION_STOPPED',()=>stop(true));
    for(const event of ['MESSAGE_DELETED','MESSAGE_SWIPED','MESSAGE_EDITED'])on(event,()=>{notice=null;paint()});
    return {
        mount(){strip.hidden=true;chat.after(strip);reset()},
        sync(){if(current!==key())reset();if(!prefs.get().finish&&notice){notice=null;paint()}},
        clear(){reset();chat.parentElement.classList.remove('jt2-note-overlay');strip.remove()},review,remember,
        clearTrip(){trip=null;paint()}
    };
}
