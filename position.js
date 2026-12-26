import {blocks,signature,pointAt} from './passage.js';
export const limit=n=>Math.max(0,Math.min(1,Number(n)||0));

export function readingPosition(chat,getCount){
    // Find the first readable floor without forcing layout for every message.
    const sections='.mes_text > '+blocks;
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
        return {i:lo,key:signature(node),point:pointAt(node,y),offset:Math.max(-5,Math.min(1,(y-rect.top)/rect.height))};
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
        const count=getCount();if(!count)return null;
        const r=chat.getBoundingClientRect();
        if(r.width<1||r.height<1)return null;
        const travel=chat.scrollHeight-chat.clientHeight,top=chat.scrollTop;
        const end=travel>3&&travel-top<3;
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
            // Collapsed rows have zero rectangles, which break the binary
            // search when a side sheet covers the regular hit-test point.
            const shown=el=>el?.matches('.mes[mesid]')&&el.offsetHeight>0;
            const crosses=el=>shown(el)&&el.getBoundingClientRect().bottom>r.top+line;
            if(!crosses(node)||node.getBoundingClientRect().top>r.top+line+2){
                node=Array.prototype.find.call(children,crosses);
            }
        }
        if(!node)return null;
        const b=node.getBoundingClientRect(),id=Number(node.getAttribute('mesid'));
        if(!Number.isInteger(id)||id<0||id>=count)return null;
        const fraction=limit((r.top-b.top)/Math.max(1,b.height));
        // A single long opening has no floor boundaries. The last viewport
        // cannot scroll past the bottom, so normalize by travel, not row
        // height. Keep the segment/fraction in document coordinates for
        // bookmarks and reflow. Multi-floor progress still includes history
        // the host has not rendered yet.
        const ratio=end||travel<=3?1:count===1?limit(top/travel):limit((id+fraction)/count);
        const segment=detail?segmentAt(node,r.top):undefined;
        return {id,fraction,end,ratio,segment,allVisible:travel<=3&&chat.scrollHeight>0};
    }

    return {anchor,segmentTarget,selectedAt};
}
export function readThrough(pos,length){
    if(!pos||!length)return -1;
    if(pos.end||pos.allVisible)return length-1;
    return Number.isInteger(pos.id)?Math.min(pos.id-1,length-1):-1;
}
