export const keyRoot = 'jiangting.study.v2';
export const clamp = (n,min,max) => Math.max(min, Math.min(max,n));
export let byId = id => document.getElementById(id);
export function bindHost(lookup){byId=lookup}
export const ctx = () => globalThis.SillyTavern.getContext();
export const generating = () => document.body.dataset.generating === 'true' || (byId('mes_stop') && getComputedStyle(byId('mes_stop')).display !== 'none');
export function read(k,fallback=null) {
    try {return JSON.parse(localStorage.getItem(k))??fallback} catch {return fallback}
}
export function write(k,v) {
    try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}
}
export function forget(k){
    try{localStorage.removeItem(k);return true}catch{return false}
}
export function hash(value) {
    let a=2166136261,b=5381;
    for(let i=0;i<value.length;i++){
        const n=value.charCodeAt(i);
        a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n;
    }
    return (a>>>0).toString(36)+'.'+(b>>>0).toString(36);
}
