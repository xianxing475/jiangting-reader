import {createFollow} from './follow.js';
import {byId,ctx,bookKey,stamp,locate,analyze} from './state.js';

export function createFlow(deps){
    const {prefs,listen,on,enabled,journal,notify,changed}=deps;
    const follow=createFollow(deps);
    const chat=byId('chat');
    const key=()=>bookKey('',ctx());
    let current='',run=null,notice=null,cleanup=0,finishJob=0;
    // Completion is a directory action. Never mount a second row under
    // the chat or change the size of the viewport when a reply ends.
    const paint=()=>changed();
    function reset(){
        follow.reset();
        clearTimeout(finishJob);clearTimeout(cleanup);
        current=key();run=notice=null;paint();
    }
    function start(type,options,dry){
        if(!enabled()||dry||['quiet','impersonate'].includes(type)||!key())return;
        if(run&&!run.ending&&ctx().groupId!=null&&run.key===key())return;
        clearTimeout(finishJob);clearTimeout(cleanup);notice=null;
        follow.started(type);
        const c=ctx();
        current=key();
        run={key:current,start:performance.now(),type,id:null,
            original:c.chat.at(-1)?.mes,previous:c.chat.length};
        paint();
    }
    function received(id,type){
        if(!run||run.key!==key()||type==='first_message'||!Number.isInteger(id))return;
        const m=ctx().chat[id];
        if(m&&!m.is_user&&!m.is_system){run.id=id;follow.received(id)}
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
            const unread=follow.finish(run.stopped);
            const msg=data[n];
            const time=Math.max(.1,(performance.now()-run.start)/1000);
            if(!run.stopped&&prefs.get().finish&&msg&&!msg.is_user&&!msg.is_system&&msg.mes&&msg.mes!=='...'){
                const v=run.type==='continue'&&run.original&&msg.mes.startsWith(run.original)?{...msg,mes:msg.mes.slice(run.original.length)}:msg;
                const words=analyze(v,n).words;
                journal.keepCursor(journal.anchor(true));
                notice={id:n,unread,stamp:stamp(msg),label:'约 '+words+' 字 · '+time.toFixed(1)+' 秒'};
                if(!unread)cleanup=setTimeout(()=>{notice=null;paint()},22000);
            }
            run=null;paint();
        },90);
    }
    function open(){
        const ref=notice;
        if(!ref||current!==key())return;
        journal.pause();
        notice=null;clearTimeout(cleanup);paint();
        if(ref.unread){
            if(!follow.jump(ref.unread))notify('回复版本已变化，请在目录里重新定位。');
            return;
        }
        const n=locate(ctx().chat,ref);
        if(n>=0)void journal.jump(n);
        else notify('这条回复已变动。');
    }
    on('GENERATION_STARTED',start);
    on('MESSAGE_RECEIVED',received);on('CHARACTER_MESSAGE_RENDERED',received);
    on('GENERATION_ENDED',()=>stop(false));on('GENERATION_STOPPED',()=>stop(true));
    for(const event of ['MESSAGE_DELETED','MESSAGE_SWIPED','MESSAGE_EDITED'])on(event,()=>{notice=null;paint()});
    listen(chat,'scrollend',()=>{
        if(notice?.unread&&chat.scrollHeight-chat.clientHeight-chat.scrollTop<4){notice=null;paint()}
    },{passive:true});
    return {
        prepare:follow.prepare,cancel:follow.cancel,open,recent:()=>current===key()?notice:null,
        mount:reset,
        sync(){if(current!==key())reset();if(!prefs.get().finish&&notice){notice=null;paint()}},
        clear:reset
    };
}
