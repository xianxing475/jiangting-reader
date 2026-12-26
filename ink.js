// Device reading preference. Never copy an uncomfortable colour into a
// shared plan and never write a style or a wrapper into the chat's text.
export const families=[
    ['red','红','#c63333'],['orange','橙','#c86a22'],['yellow','黄','#c3a329'],['green','绿','#398541'],
    ['cyan','青','#138784'],['blue','蓝','#396aca'],['purple','紫','#8b52b8'],['pink','粉','#c4468c']
];
export const validInk=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
export const limit=12;
export const inkDefaults={
    body:{light:'#262626',dark:'#e6e6e6'},
    quote:{light:'#754224',dark:'#f2c39a'},
    aside:{light:'#4c5a61',dark:'#b8cbd4'}
};
const safe=(value,fallback)=>validInk(value)?value.toLowerCase():fallback;
const pair=(value,base)=>({light:safe(value?.light,base.light),dark:safe(value?.dark,base.dark)});
export function cleanInk(value){
    // An explicit request for the original colours is different from a
    // never-configured reader, where the user's existing cast still applies.
    if(value?.mode==='off')return {mode:'off'};
    if(!value||!['all','roles','avoid'].includes(value.mode))return;
    const keys=Array.isArray(value.avoid)?value.avoid.slice(0,32):[];
    const avoid=families.map(([k])=>k).filter(k=>keys.includes(k));
    const list=Array.isArray(value.exact)?value.exact.slice(0,limit*2):[];
    const exact=[...new Set(list.filter(validInk).map(v=>v.toLowerCase()))].slice(0,limit);
    if(value.mode==='avoid'&&!avoid.length&&!exact.length)return;
    const result={mode:value.mode,...pair(value,inkDefaults.body),avoid};
    if(exact.length)result.exact=exact;
    if(value.mode==='roles'||value.quote||value.aside){
        for(const role of ['quote','aside'])result[role]=pair(value[role],inkDefaults[role]);
    }
    return result;
}
let brush;
export function rgb(value){
    if(validInk(value))return value.slice(1).match(/../g).map(n=>parseInt(n,16));
    if(!value||typeof value!=='string')return;
    const match=/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value);
    if(match)return Number(match[4])===0?undefined:match.slice(1,4).map(Number);
    // Computed color-mix(), oklch() and wide-gamut colours need sRGB conversion.
    if(!/^(?:color|(?:ok)?l(?:ab|ch))\(/.test(value)||typeof document==='undefined')return;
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
export const inkHex=triple=>triple&&'#'+triple.map(n=>n.toString(16).padStart(2,'0')).join('');
// Mirror the base reading palette, including book-common.css's 62% aside.
export function originalInks(vars,p,fit=false){
    const body=vars['--SmartThemeBodyColor']||vars['--jt-ink'];
    const em=rgb(vars['--SmartThemeEmColor']),sub=rgb(vars['--jt-sub']);
    const aside=em&&sub?inkHex(fit?sub:em.map((v,i)=>Math.round(.62*v+.38*sub[i]))):body;
    return {body,quote:p.quote?vars['--SmartThemeQuoteColor']||body:body,aside:p.aside?aside:body};
}
function familyOf(triple){
    if(!triple)return;
    const [r,g,b]=triple,hi=Math.max(r,g,b),span=hi-Math.min(r,g,b);
    if(span<15)return; // Near-neutral paper inks have no useful hue.
    const h=(((hi===r?(g-b)/span:hi===g?2+(b-r)/span:4+(r-g)/span)*60)+360)%360;
    return h<16||h>=342?'red':h<44?'orange':h<72?'yellow':h<158?'green':
        h<193?'cyan':h<256?'blue':h<295?'purple':'pink';
}
export const colorFamily=value=>familyOf(rgb(value));
export function replaces(p,value){
    if(p?.mode!=='avoid')return p?.mode==='all'||p?.mode==='roles';
    const triple=rgb(value);
    return !!triple&&(p.avoid.includes(familyOf(triple))||!!p.exact?.includes(inkHex(triple)));
}
export function inkColor(p,dark,role='body'){
    if(!p)return;
    const key=dark?'dark':'light';
    if(p.mode==='roles'&&role!=='body')return p[role]?.[key]||inkDefaults[role][key];
    const color=p[key];
    if(p.mode!=='avoid'||!replaces(p,color))return color;
    // A neutral fallback must itself be outside the exact colour list.
    for(let i=0;i<=limit;i++){
        const n=dark?230+i:38-i,neutral=inkHex([n,n,n]);
        if(!p.exact?.includes(neutral))return neutral;
    }
}

const attr='data-jt39-ink';
const ignore='a,button,code,pre,svg,iframe,input,textarea,select,dialog,[hidden],[inert],[aria-hidden=true],[contenteditable],[data-jt2-ignore],[role=button],[onclick],[data-action],.spoiler,.mes_reasoning';
const plain='p[data-jt39-flow~="p"]';
const player=plain+','+plain+' :is(q,em,i,b,strong,u,s,del,ins,span,mark):not([data-jt39-flow])';
// The chooser and the renderer must agree on which text can be recoloured.
export function inkTargets(row,chat){
    if(row.parentElement!==chat||!row.matches('.mes[is_system=false]:not(.smallSysMes)'))return [];
    const root=row.querySelector(':scope>.mes_block>.mes_text');
    if(!root||root.matches(ignore))return [];
    const user=row.getAttribute('is_user')==='true';
    if(user&&!document.body.classList.contains('jt2-active'))return [];
    const items=[...root.querySelectorAll(user?player:'[data-jt2-prose]')];
    if(user?!root.firstElementChild:root.hasAttribute('data-jt2-prose'))items.push(root);
    return items.filter(el=>!el.closest(ignore)&&(!el.firstElementChild||!el.querySelector(ignore)));
}
function roleFor(el){
    const owner=el.closest('q,em,i,[data-jt38-voice]');
    return !owner?'body':owner.matches('q,[data-jt38-voice]')?'quote':'aside';
}
// A CSS Highlight has no element of its own. Keep its unfiltered colour only
// while the browser owns the corresponding highlight, never its chat text.
export const voiceSources=new WeakMap();
const variables={body:'--jt39-ink',quote:'--jt39-quote',aside:'--jt39-aside'};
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
            for(const el of row.querySelectorAll('['+attr+']'))el.removeAttribute(attr);
            const targets=inkTargets(row,chat);
            if(targets.length)matches.set(row,targets);
        }
        pending.clear();
        for(const [row,items] of matches){
            const hits=rule.mode!=='avoid'?items:items.filter(el=>{
                const color=getComputedStyle(el).color;
                if(!cache.has(color))cache.set(color,replaces(rule,color));
                return cache.get(color);
            });
            if(hits.length)marked.set(row,hits);
        }
        for(const row of matches.keys())for(const el of marked.get(row)||[]){
            const role=rule.mode==='roles'?roleFor(el):'body';
            const force=el.style.getPropertyPriority('color')==='important';
            el.setAttribute(attr,role+(force?' force':''));
        }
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
        for(const name of Object.values(variables))chat.style.removeProperty(name);
    }
    function sync(layout){
        const p=layout?.type,ink=p?.prose!=='card'&&p?.readerInk;
        if(!ink||ink.mode==='off'){clear();return}
        const next=JSON.stringify([ink,layout.night,layout.palette?.vars,p.quote,p.aside,p.mode,layout.print]);
        if(signature===next)return;
        rule=ink;signature=next;
        for(const [role,name] of Object.entries(variables))chat.style.setProperty(name,inkColor(rule,layout.night,role));
        for(const row of chat.children)if(row.matches('.mes'))queue(row);
    }
    return {sync,queue,clear,release,owns:row=>marked.has(row),voices:el=>{
        if(rule&&rule.mode!=='all')queue(el.closest('.mes'));
    }};
}
