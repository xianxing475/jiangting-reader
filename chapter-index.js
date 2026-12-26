import {ctx} from './host.js';
import {analyze,transcript} from './transcript.js';
export function chapterIndex({current,announce,publish}){
    let epoch=0,indexJob=0,measurements=[];
    function cancel(){
        clearTimeout(indexJob);epoch++;measurements=[];
    }
    // The host can announce a newly opened chat once per rendered message
    // and again with CHAT_CHANGED. Publish the count immediately and merge
    // those requests. Building the chapter list never delays the first paint.
    function queueIndex(delay=150){
        if(!current())return;
        clearTimeout(indexJob);
        announce(ctx().chat?.length||0);
        const pending=++epoch;
        indexJob=setTimeout(()=>{if(pending===epoch&&current())index()},delay);
    }
    // Use cached row metadata. Work in short batches when a long chat is first opened.
    function index(force=false){
        clearTimeout(indexJob);
        const version=++epoch;
        if(!current())return;
        const messages=ctx().chat, rows=[],allowCache=!force,scanCount=messages.length;
        announce(scanCount);let i=0,characters=0;
        const fresh=[];
        const step=()=>{
            if(version!==epoch||!current())return;
            const start=performance.now();
            for(;i<scanCount;i++){
                const m=messages[i];
                const before=allowCache&&measurements[i];
                const story=transcript(m)?'turn':m&&!m.is_system&&!m.extra?.isSmallSys?'visible':'skip';
                const item=before&&before.node===m&&before.source===m?.mes&&before.story===story&&before.user===m?.is_user?
                    before:{...analyze(m,i),node:m,source:m?.mes,story,user:m?.is_user};
                fresh.push(item);characters+=item.words;
                if(item.titles.length)rows.push(...item.titles);
                if((i%4===3||item.source?.length>12000)&&performance.now()-start>=6){i++;indexJob=setTimeout(step,12);return}
            }
            if(!current()||version!==epoch)return;
            measurements=fresh;publish(characters,rows,fresh);
        };
        step();
    }

    return {queueIndex,index,cancel};
}
