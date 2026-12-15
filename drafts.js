import {byId,bookKey,ctx,read,write,forget} from './state.js';

export function createDrafts({prefs,listen,on,enabled,notify}){
    const area=byId('send_textarea'),prefix=prefs.scope+'.draft.';
    const keyFor=()=>{const k=bookKey('',ctx());return k?prefix+k.slice(6):''};
    let key='',job=0,pending=null,previous='',restoring=false,enabledHere=false,warned=false,ready=false;
    const warn=()=>{if(!warned)notify('本地空间不足，草稿暂未保存。');warned=true};
    const allowed=s=>Boolean(s.trim()&&!s.trimStart().startsWith('/')&&s.length<=120000);
    function flush(){
        clearTimeout(job);
        if(!pending)return;
        const d=pending;pending=null;
        if(!allowed(d.body)){forget(d.key);return}
        if(!write(d.key,{v:1,body:d.body,start:d.start,end:d.end,time:Date.now()}))warn();
    }
    function changed(){
        if(restoring||!enabled()||!enabledHere||!key||key!==keyFor())return;
        previous=area.value;
        pending={key,body:previous,start:area.selectionStart,end:area.selectionEnd};
        clearTimeout(job);
        if(!previous)flush();else job=setTimeout(flush,360);
    }
    function fill(value,start=value.length,end=start){
        restoring=true;
        try{
            area.value=value;area.setSelectionRange(start,end);
            area.dispatchEvent(new Event('input',{bubbles:true}));
        }finally{restoring=false}
    }
    function sync(){
        const next=keyFor(),active=Boolean(prefs.get().drafts);
        if(ready&&next===key&&enabledHere===active)return;
        flush();
        // Only retire an input we observed in the previous chat. Never replace text
        // supplied by the host or other extensions for a newly loaded chat.
        if(key&&key!==next&&enabledHere&&previous&&area.value===previous)fill('');
        key=next;enabledHere=active;ready=true;previous='';
        if(!key||!active)return;
        if(!area.value){
            const d=read(key);
            if(d?.v===1&&typeof d.body==='string'&&allowed(d.body)){
                fill(d.body,d.start,d.end);notify('已恢复本段聊天的草稿');
            }
        }
        previous=area.value;
    }
    function clearAll(){
        pending=null;clearTimeout(job);let ok=true;
        try{
            for(let i=localStorage.length-1;i>=0;i--){
                const k=localStorage.key(i);
                if(k?.startsWith(prefix)&&!forget(k))ok=false;
            }
        }catch{ok=false}
        notify(ok?'已清除江汀草稿，当前输入保留。':'部分草稿未能清除。');
    }
    listen(area,'input',changed);
    listen(window,'pagehide',flush);
    listen(document,'visibilitychange',()=>{if(document.hidden)flush()});
    on('MESSAGE_SENT',()=>{
        if(!enabled()||!key||!enabledHere||key!==keyFor())return;
        if(area.value===''){previous='';pending=null;clearTimeout(job);forget(key)}
    });
    return {sync,clearAll,flush,leave(){flush();previous=key='';ready=enabledHere=false}};
}
