import {inkHex,inkTargets,limit,rgb,voiceSources} from './ink.js';

// This is a one-shot read for the chooser. Sample actual text rectangles,
// not container colours, off-screen parts of a long message or nearby UI.
export function visibleInks(chat){
    if(!chat?.isConnected)return [];
    const colors=new Set(),box=chat.getBoundingClientRect();
    const screen=window.visualViewport,x=screen?.offsetLeft||0,y=screen?.offsetTop||0;
    const top=Math.max(y,box.top),bottom=Math.min(y+(screen?.height||innerHeight),box.bottom);
    const left=Math.max(x,box.left),right=Math.min(x+(screen?.width||innerWidth),box.right);
    const overlaps=r=>r.width>0&&r.height>0&&r.bottom>top&&r.top<bottom&&r.left<right&&r.right>left;
    const visible=range=>Array.from(range.getClientRects()).some(overlaps);
    const shown=el=>el.checkVisibility?.({opacityProperty:true,visibilityProperty:true})!==false;
    const add=value=>{
        const color=inkHex(rgb(value));
        if(color)colors.add(color);
    };
    // Suppress our CSS for the duration of this synchronous read only.
    // No paint, preference change, reflow of the text or DOM replacement.
    const active=chat.style.getPropertyValue('--jt39-ink');
    if(active)chat.setAttribute('data-jt39-sampling','');
    try{
        for(const [name,highlight] of globalThis.CSS?.highlights||[]){
            if(!name.startsWith('jt38-')||!voiceSources.has(highlight))continue;
            for(const range of highlight){
                const parent=range.startContainer.parentElement;
                if(parent&&chat.contains(parent)&&shown(parent)&&visible(range)){
                    add(voiceSources.get(highlight));break;
                }
            }
        }
        const range=document.createRange();
        for(const row of chat.children){
            if(!row.matches('.mes[is_system=false]')||!overlaps(row.getBoundingClientRect()))continue;
            for(const el of inkTargets(row,chat)){
                if(!overlaps(el.getBoundingClientRect())||!shown(el))continue;
                for(const n of el.childNodes){
                    if(n.nodeType!==3||!n.data.trim())continue;
                    range.selectNodeContents(n);
                    if(!visible(range))continue;
                    add(getComputedStyle(el).color);break;
                }
                if(colors.size>=limit*2)break;
            }
            if(colors.size>=limit*2)break;
        }
        return [...colors].slice(0,limit*2);
    }finally{
        if(active)chat.removeAttribute('data-jt39-sampling');
    }
}
