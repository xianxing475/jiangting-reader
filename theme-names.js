// ST saves option values by name. TT also binds them to chats and characters.
// Keep the host keys intact, including when an option has no explicit value.
import {originals as looks} from './palettes.js';
import {byId,ctx} from './state.js';

const legacy=p=>'江汀 · '+p.name;
const alternate=(p,i=1)=>p.name+'（书房'+(i===1?'':' '+i)+'）';
const legacyKeys=new Map(looks.map(p=>[legacy(p),p]));
const shortKeys=new Map(looks.map(p=>[p.name,p]));
export function namedLook(name){
    if(typeof name!=='string')return;
    return legacyKeys.get(name)||shortKeys.get(name.replace(/（书房(?: (?:[2-9]|\d{2,}))?）$/,''));
}
export const themeTitle=name=>legacyKeys.get(name)?.name||name;
const optionsOf=select=>Array.from(select?.options||[]);
const occupied=select=>new Set(optionsOf(select).map(o=>o.value));
function availableLabel(p,names){
    if(!names.has(p.name))return p.name;
    let i=1;
    while(names.has(alternate(p,i)))i++;
    return alternate(p,i);
}

// Both readers of the host menu must see the same label and availability.
// Avoid replacing options on every resize, slider input or theme switch.
export function mirrorThemes(source,target,value){
    const options=optionsOf(source);
    target.disabled=!source||source.matches(':disabled');
    if(target.length!==options.length||options.some((o,i)=>{
        const copy=target.options[i];
        return copy.value!==o.value||copy.label!==o.label||copy.disabled!==o.matches(':disabled');
    })){
        target.replaceChildren(...options.map(o=>{
            const copy=new Option(o.label,o.value);
            copy.disabled=o.matches(':disabled');
            return copy;
        }));
    }
    if(target.value!==value)target.value=value;
    return options;
}

const pending=new WeakMap();
export function watchThemes(select,changed){
    if(!select)return ()=>{};
    const originals=new Map();
    function refresh(){
        const names=occupied(select),saved=pending.get(select);
        for(const [id,name] of saved||[])if(names.has(name))saved.delete(id);
        // An option's visible label need not be its storage key.
        for(const o of select.options)if(!legacyKeys.has(o.value))names.add(o.label);
        for(const [o,prev] of originals)if(!select.contains(o)||o.value!==prev.key)originals.delete(o);
        for(const o of select.options){
            const key=o.value,p=legacyKeys.get(key);
            if(!p)continue;
            // Respect labels supplied by another extension. A cloned option can
            // already have the short text left by our previous instance.
            if(namedLook(o.textContent)!==p||namedLook(o.label)!==p)continue;
            const label=availableLabel(p,names);
            if(!originals.has(o)){
                const implicit=!o.hasAttribute('value');
                originals.set(o,{key,implicit,hasLabel:o.hasAttribute('label')});
                if(implicit)o.value=key;
            }
            if(o.textContent!==label)o.textContent=label;
            if(o.label!==label)o.label=label;
            originals.get(o).shown=label;
        }
    }
    refresh();
    const observer=new MutationObserver(()=>{refresh();changed()});
    observer.observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['value','label','disabled']});
    return ()=>{
        observer.disconnect();
        for(const [o,prev] of originals){
            if(o.value!==prev.key)continue;
            if(o.textContent===prev.shown)o.textContent=prev.key;
            if(prev.hasLabel&&o.label===prev.shown)o.label=prev.key;
            if(prev.implicit&&o.textContent===prev.key)o.removeAttribute('value');
        }
        originals.clear();
    };
}

// A bare name can belong to someone else. Only keep the verdict for this
// exact option and value, never the host's settings or the sheet itself.
const checked=new WeakMap();
function belongs(o){
    const result=checked.get(o);
    if(result?.value===o.value)return result.own;
}
export function markActive(select,native){
    const o=select?.selectedOptions[0];
    if(o&&namedLook(o.value)&&!legacyKeys.has(o.value))checked.set(o,{value:o.value,own:native});
}
function entry(select,p){
    const choices=optionsOf(select).filter(o=>namedLook(o.value)===p&&belongs(o)!==false);
    return choices.find(o=>o.selected)||choices.find(o=>legacyKeys.has(o.value))||
        choices.find(o=>o.value!==p.name)||choices[0];
}
export function hostValue(select,p){
    return p&&entry(select,p)?.value||select.value;
}
export function missingThemes(){
    const select=byId('themes');
    if(!select?.options.length)return;
    const ids=new Set(pending.get(select)?.keys());
    for(const o of select.options){
        const p=namedLook(o.value);
        if(p&&belongs(o)!==false)ids.add(p.id);
    }
    return looks.length-ids.size;
}

function matchesSheet(p,css){
    if(typeof css!=='string')return false;
    const id=css.match(/--jt-edition\s*:\s*([a-z]+)\s*;/)?.[1];
    return (!id||id===p.id)&&/--jt-page\s*:/.test(css)&&/--jt-serif\s*:/.test(css);
}
const headers=()=>ctx().getRequestHeaders();
async function catalog(select){
    const response=await fetch('/api/settings/get',{method:'POST',headers:headers(),body:'{}'});
    if(!response.ok)throw Error('theme list unavailable');
    const {themes}=await response.json();
    if(!Array.isArray(themes)||select!==byId('themes'))throw Error('theme list changed');
    const entries=new Map();
    for(const theme of themes){
        const name=theme?.name,p=namedLook(name);
        if(p)entries.set(name,legacyKeys.has(name)||matchesSheet(p,theme.custom_css)?p:null);
    }
    for(const o of select.options)if(entries.has(o.value))checked.set(o,{value:o.value,own:!!entries.get(o.value)});
    return entries;
}

// A previously installed reader may be missing just one old theme, with a
// third-party namesake still present. Check on demand, never on chat updates.
export async function reviewNames(){
    const select=byId('themes'),names=occupied(select);
    if(optionsOf(select).some(o=>{
        const p=namedLook(o.value);
        return p&&!names.has(legacy(p))&&belongs(o)===undefined;
    }))await catalog(select);
}

export async function fillThemes(){
    const select=byId('themes');
    if(!select?.options.length)return;
    if(!pending.has(select))pending.set(select,new Map());
    const saved=pending.get(select),before=occupied(select);
    if(looks.every(p=>saved.has(p.id)||before.has(legacy(p))))return 0;
    // The dropdown can lag behind an import or a completed save in another
    // tab. Reserve all matching names on disk before choosing a filename.
    const existing=await catalog(select);
    for(const [name,p] of existing)if(p&&!before.has(name))saved.set(p.id,name);
    let added=0;
    for(const p of looks){
        if(saved.has(p.id)||entry(select,p))continue;
        const response=await fetch(new URL('themes/'+p.id+'.json',import.meta.url));
        if(!response.ok)throw Error('theme '+response.status);
        const theme=await response.json();
        if(theme.name!==p.name||!matchesSheet(p,theme.custom_css)||/@import/i.test(theme.custom_css))throw Error('invalid theme');
        if(select!==byId('themes')||!select.options.length)throw Error('theme list changed');
        if(saved.has(p.id)||entry(select,p))continue;
        const names=occupied(select);
        for(const name of existing.keys())names.add(name);
        theme.name=availableLabel(p,names);
        const save=await fetch('/api/themes/save',{method:'POST',headers:headers(),body:JSON.stringify(theme)});
        if(!save.ok)throw Error('save '+save.status);
        saved.set(p.id,theme.name);added++;
    }
    return added;
}
