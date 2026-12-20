import {read,write,forget,clamp} from './state.js';

// The optional memory stores one small speed bias per device. It never saves
// reading locations, text, timestamps or a gesture history.
export function createRhythm(chat,prefs,speed){
    let bias=0,rate=1,target=1,after=null,started=0,slot='',sample=0;
    const key=()=>prefs.scope+'.cadence34.'+prefs.slot();
    function sync(){
        const next=key();
        if(next===slot)return;
        slot=next;after=null;
        const saved=read(slot,0);
        bias=Number.isFinite(saved)?clamp(saved,-.18,.12):0;
    }
    function learn(delta){
        if(!prefs.get().paceMemory)return;
        sync();bias=clamp(Math.round((bias+delta)*100)/100,-.18,.12);
        write(slot,bias);
    }
    function beat(){
        const b=chat.getBoundingClientRect(),y=b.top+b.height*.4;
        const p=document.elementFromPoint(b.left+b.width*.46,y);
        if(!p||!chat.contains(p))return 1;
        if(p.closest('.jt35-chapter'))return .49;
        if(p.closest('img,video,figure,iframe,table,pre,canvas,svg'))return .48;
        const block=p.closest('p,blockquote,h1,h2,h3,h4,li');
        if(!block||!block.closest('.mes_text'))return 1;
        if(/^H[1-4]$/.test(block.tagName))return .49;
        const r=block.getBoundingClientRect();
        const h=parseFloat(getComputedStyle(block).lineHeight)||32;
        if(y-r.top<h*.7||r.bottom-y<h*.45)return .77;
        return 1;
    }
    function heartbeat(){
        const p=prefs.get();sync();
        target=(p.rhythm?beat():1)*(p.paceMemory?1+bias:1);
    }
    function start(){
        started=performance.now();after=null;rate=1;sample=0;heartbeat();
    }
    function pause(){
        if(prefs.get().paceMemory&&performance.now()-started>5000)
            after={time:performance.now(),top:chat.scrollTop};
    }
    function moved(){
        if(!after)return;
        const change=(chat.scrollTop-after.top)/Math.max(1,chat.clientHeight);
        if(performance.now()-after.time<6500&&Math.abs(change)<1.25){
            if(change<-.12)learn(-.03);
            else if(change>.32)learn(.02);
        }
        after=null;
    }
    return {start,pause,moved,heartbeat,
        forget(){forget(key());slot='';after=null;bias=0;target=rate=1},
        clear(){after=null;rate=target=1},
        speed(){
            const t=performance.now();
            rate+=(target-rate)*Math.min(1,(t-sample)/280);
            sample=t;return speed()*rate;
        }
    };
}
