import {hash} from './host.js';
// Theme names are host identifiers and may be longer than the UI labels.
export const themeKey=name=>typeof name==='string'&&name?hash(name):'';
export function themeMemory(value){
    const out={};
    if(!value||typeof value!=='object')return out;
    for(const [id,item] of Object.entries(value).slice(-256)){
        if(!/^[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/.test(id)||!['tools','blend','off'].includes(item?.mode))continue;
        out[id]={mode:item.mode,classic:item.classic===true,paper:item.paper===true,ink:item.ink===true};
    }
    return out;
}
