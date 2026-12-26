// Device-only immersion overrides. Never copy these into a role, preset or shared layout.
export const modes={light:'轻度沉浸',normal:'深度沉浸',mega:'MEGA'};
export const toolbar=['toc','reading','auto','focus','mega'];
export const mobileTools=[...toolbar,'marks','night','shelf'];
export function cleanBar(list){
    if(!Array.isArray(list))return;
    const order=[...new Set(list.filter(k=>mobileTools.includes(k)))].slice(0,5);
    if(!order.includes('reading'))order.splice(4,1,'reading');
    return order;
}
const common={top:false,bar:'fixed',input:false,progress:true,avatars:true,actions:true,markers:true,weather:true};
const presets={
    light:{...common,top:true,input:true,maskFloat:false,player:'show'},
    normal:{...common,bar:'auto'},
    mega:{...common,input:true,bar:'gesture',progress:false}
};
export function cleanViews(source){
    const result={};
    for(const id of Object.keys(modes)){
        const row=source?.[id];
        if(!row||typeof row!=='object'||Array.isArray(row))continue;
        const out={};
        for(const key of ['top','input','progress','avatars','actions','markers','weather','maskFloat']){
            if(typeof row[key]==='boolean'&&!(id==='mega'&&key==='input'))out[key]=row[key];
        }
        if(id!=='mega'&&['fixed','auto','handle'].includes(row.bar))out.bar=row.bar;
        if(['show','fold','hide'].includes(row.player))out.player=row.player;
        if(Object.keys(out).length)result[id]=out;
    }
    if(Object.keys(result).length)return result;
}
// 1.7 shared these two choices. Keep inheriting them until a view is customized.
export function viewFor(p,id=p.immersion){
    return {maskFloat:p.maskFloat!==false,player:p.player||'show',...presets[id],...p.views?.[id]};
}
export function patchView(p,changes){
    const id=p.immersion,views={...p.views};
    if(changes)views[id]={...views[id],...changes};
    else delete views[id];
    return {views};
}
export function playerMode(p){
    const id=document.body.dataset.jtView;
    return id?viewFor(p,id).player:p.player;
}
