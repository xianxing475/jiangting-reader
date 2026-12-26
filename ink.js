// Device reading preference. Never copy an uncomfortable colour into a
// shared plan and never write a style or a wrapper into the chat's text.
export const families=[
    ['red','红','#c63333'],['orange','橙','#c86a22'],['yellow','黄','#c3a329'],['green','绿','#398541'],
    ['cyan','青','#138784'],['blue','蓝','#396aca'],['purple','紫','#8b52b8'],['pink','粉','#c4468c']
];
export const validInk=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
export function cleanInk(value){
    if(!value||!['all','avoid'].includes(value.mode))return;
    const avoid=families.map(([k])=>k).filter(k=>Array.isArray(value.avoid)&&value.avoid.includes(k));
    if(value.mode==='avoid'&&!avoid.length)return;
    const safe=(value,fallback)=>validInk(value)?value.toLowerCase():fallback;
    return {mode:value.mode,light:safe(value.light,'#262626'),dark:safe(value.dark,'#e6e6e6'),avoid};
}
let brush;
export function rgb(value){
    if(validInk(value))return value.slice(1).match(/../g).map(n=>parseInt(n,16));
    if(!value||typeof value!=='string')return;
    const match=/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value);
    if(match)return match[4]==='0'?undefined:match.slice(1,4).map(Number);
    // Computed color-mix(), oklch() and wide-gamut colours need sRGB conversion.
    if(!/^color\(|^(?:ok)?l(?:ab|ch)\(/.test(value))return;
    if(!brush){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
        brush=canvas.getContext('2d',{willReadFrequently:true});
    }
    if(!brush)return;
    brush.clearRect(0,0,1,1);brush.fillStyle='transparent';brush.fillStyle=value;
    brush.fillRect(0,0,1,1);
    const px=brush.getImageData(0,0,1,1).data;
    if(px[3])return [px[0],px[1],px[2]];
}
export function colorFamily(value){
    const triple=rgb(value);if(!triple)return;
    const [r,g,b]=triple,hi=Math.max(r,g,b),span=hi-Math.min(r,g,b);
    if(span<15)return; // Near-neutral paper inks have no useful hue.
    const h=(((hi===r?(g-b)/span:hi===g?2+(b-r)/span:4+(r-g)/span)*60)+360)%360;
    return h<16||h>=342?'red':h<44?'orange':h<72?'yellow':h<158?'green':
        h<193?'cyan':h<256?'blue':h<295?'purple':'pink';
}
export const replaces=(p,value)=>p?.mode==='all'||p?.mode==='avoid'&&p.avoid.includes(colorFamily(value));
export function inkColor(p,dark){
    if(!p)return;
    const color=dark?p.dark:p.light;
    return p.mode==='avoid'&&replaces(p,color)?(dark?'#e6e6e6':'#262626'):color;
}

const attr='data-jt39-ink';
const ignore='a,button,code,pre,svg,iframe,input,textarea,select,dialog,[hidden],[aria-hidden=true],[contenteditable],[data-jt2-ignore],[role=button],[onclick],[data-action],.spoiler,.mes_reasoning';
const plain='p[data-jt39-flow~="p"]';
const player=plain+','+plain+' :is(q,em,i,b,strong,u,s,del,ins,span,mark):not([data-jt39-flow])';
// Reuse the typesetter's dirty rows. Batch all colour reads before writes.
// In the default mode there are no style reads, markers or extra observers.
export function createInk(chat){
    const pending=new Set(),marked=new Map();
    let rule,signature='',queued=false;
    function release(row){
        for(const el of marked.get(row)||[])el.removeAttribute(attr);
        marked.delete(row);
    }
    function flush(){
        queued=false;
        if(!rule||!pending.size)return;
        const matches=new Map(),cache=new Map();
        for(const row of pending){
            release(row);
            if(row.parentElement!==chat||row.getAttribute('is_system')!=='false'||row.matches('.smallSysMes'))continue;
            const root=row.querySelector(':scope>.mes_block>.mes_text');
            if(!root||root.matches(ignore))continue;
            for(const el of root.querySelectorAll('['+attr+']'))el.removeAttribute(attr);
            root.removeAttribute(attr);
            const user=row.getAttribute('is_user')==='true';
            if(user&&!document.body.classList.contains('jt2-active'))continue;
            const items=[...root.querySelectorAll(user?player:'[data-jt2-prose]')];
            if(user?!root.firstElementChild:root.hasAttribute('data-jt2-prose'))items.push(root);
            const targets=items.filter(el=>!el.closest(ignore)&&!el.querySelector('a,.spoiler,[data-jt2-ignore]'));
            if(targets.length)matches.set(row,targets);
        }
        pending.clear();
        for(const [row,items] of matches){
            const hits=rule.mode==='all'?items:items.filter(el=>{
                const color=getComputedStyle(el).color;
                if(!cache.has(color))cache.set(color,replaces(rule,color));
                return cache.get(color);
            });
            if(hits.length)marked.set(row,hits);
        }
        for(const row of matches.keys())for(const el of marked.get(row)||[])el.setAttribute(attr,'');
    }
    function queue(row){
        if(!rule||!row)return;
        pending.add(row);
        if(!queued){queued=true;queueMicrotask(flush)}
    }
    function clear(){
        if(!rule)return;
        rule=undefined;signature='';pending.clear();
        for(const row of marked.keys())release(row);
        for(const el of chat.querySelectorAll('['+attr+']'))el.removeAttribute(attr);
        chat.style.removeProperty('--jt39-ink');
    }
    function sync(layout){
        const p=layout?.type,ink=p?.prose!=='card'&&p?.readerInk;
        if(!ink){clear();return}
        const next=JSON.stringify([ink,layout.night,layout.palette?.vars,p.quote,p.aside,p.mode,layout.print]);
        if(signature===next)return;
        rule=ink;signature=next;
        chat.style.setProperty('--jt39-ink',inkColor(rule,layout.night));
        for(const row of chat.children)if(row.matches('.mes'))queue(row);
    }
    return {sync,queue,clear,release,owns:row=>marked.has(row),voices:el=>{
        if(rule?.mode==='avoid')queue(el.closest('.mes'));
    }};
}
