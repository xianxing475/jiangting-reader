// Compatibility exports keep historical imports intact.
import {keyRoot,clamp,ctx,read,write,forget,hash} from './host.js';
export * from './host.js';
export * from './transcript.js';
export {fontStore} from './local-fonts.js';
import {cleanPrints,adjustPrint,selectPrint} from './press.js';
import {cleanInk} from './ink.js';
import {modes,cleanViews,cleanBar} from './views.js';
import { looks } from './palettes.js';
import {faces,fontRoles,isFileFont} from './collection.js';
const fontIds=faces.map(f=>f.id);
const slots=['font',...fontRoles.map(([k])=>k)];
// A shared plan contains type preferences, never a local file fingerprint.
export function publicFonts(layout){
    const out={...layout};
    for(const k of slots)if(isFileFont(out[k]))out[k]=k==='font'?'song':'inherit';
    if(out.printLayouts)out.printLayouts=Object.fromEntries(Object.entries(out.printLayouts)
        .map(([id,item])=>[id,{...item,adjust:publicFonts(item.adjust)}]));
    return out;
}

export const look = id => looks.find(p => p.id === id);
export const tools = ['shelf','toc','marks','reading','night','auto','focus','bar'];
export const defaults = ['shelf','toc','marks','reading','auto','focus','bar'];
export const range = {
    size:[14,32,.5], line:[1.4,2.6,.05], gap:[0,2,.05], width:[560,1240,10], margin:[10,56,1],
    letter:[0,.18,.01], opacityMega:[45,100,5],grain:[0,100,5], weight:[300,700,100], speed:[6,84,2]
};
const enums = {
    motionUI:['full','soft','off'], immersion:Object.keys(modes),statusBar:['page','full','system'],
    texture:['match','plain','xuan','vellum','book','kraft','letter','grid','glass'],
    prose:['smart','book','card'],
    tint:['native',...looks.map(t=>t.id)],
    plan:['custom','classic','story','chat','write','dusk','clean'],
    pace:['manual','slow','steady','brisk','quick'],
    mode:['novel','scene','talk'],shortcuts:['typing','always','off'],
    font:fontIds,selectionMenu:['study','native','both'],
    ...Object.fromEntries(fontRoles.map(([k])=>[k,['inherit',...fontIds]])), align:['justify','left'], title:['classic','simple','start'],
    player:['show','fold','hide'], auto:['off','system','clock'], hand:['left','right'],
    art:['match','plain','original',...looks.map(t=>t.id)], paper:['match',...looks.map(t=>t.id)],
    light:looks.filter(t=>!t.dark).map(t=>t.id), dark:looks.filter(t=>t.dark).map(t=>t.id)
};
const bools = ['indent','quote','aside','actors','motion','pageShade','resume','dockNative','toolFold','readout',
    'maskFloat','hideIme','focusMotion','drafts','selection','avatar','autoFocus','finish','quietMeta','safeTouch','softRead','smartFollow','quietWrite','rhythm','paceMemory','keepTime'];
export const defaultGrain=0;
// Stamp only stored preferences. Named plans and shared layouts remain explicit choices.
export function paperPrefs(v){
    if(!v||v.grainSet38===true||!Number.isFinite(v.grain))return v;
    return {...v,grain:defaultGrain,grainSet38:true};
}
const actualDefault = {
    tint:'native',plan:'custom',pace:'manual',softRead:true,
    texture:'match',immersion:'normal',statusBar:'page',maskFloat:true,hideIme:true,opacityMega:95,focusMotion:true,motionUI:'full',smartFollow:true,quietWrite:true,rhythm:false,paceMemory:false,keepTime:true,
    mode:'scene',shortcuts:'typing',drafts:true,selection:true,selectionMenu:'study',
    headingFont:'inherit',quoteFont:'inherit',asideFont:'inherit',
    prose:'smart',avatar:true,autoFocus:false,finish:true,quietMeta:true,safeTouch:true,
    font:'song',quote:true,aside:true,actors:false,grain:defaultGrain,letter:.027,weight:500,title:'classic',
    align:'justify',art:'match',paper:'match',motion:false,light:'day',dark:'night',auto:'off',
    morning:'07:00',evening:'19:00',player:'show',speed:22,hand:'right',resume:true,readout:true,
    dockNative:false,toolFold:false
};
export function normalize(v={}, full=true) {
    const out=full?{...actualDefault}:{};
    if(!v || typeof v!=='object'||Array.isArray(v))return out;
    for(const [k,[lo,hi]] of Object.entries(range)){
        if(Number.isFinite(v[k]))out[k]=clamp(+v[k].toFixed(3),lo,hi);
    }
    for(const [k,allowed] of Object.entries(enums))if(allowed.includes(v[k]))out[k]=v[k];
    for(const k of slots)if(isFileFont(v[k]))out[k]=v[k];
    const layouts=cleanPrints(v.printLayouts,normalize);
    if(layouts)out.printLayouts=layouts;
    // Import both global and per-character switches from 2.2.1.
    if(!enums.prose.includes(v.prose)&&typeof v.cardSafe==='boolean')out.prose=v.cardSafe?'card':'smart';
    for(const k of bools)if(typeof v[k]==='boolean')out[k]=v[k];
    // A user who disabled the former "selection" switch keeps the system menu.
    if(!enums.selectionMenu.includes(v.selectionMenu)&&typeof v.selection==='boolean')out.selectionMenu=v.selection?'study':'native';
    if(out.selectionMenu)out.selection=out.selectionMenu!=='native';
    for(const k of ['morning','evening'])if(typeof v[k]==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v[k]))out[k]=v[k];
    const ink=cleanInk(v.readerInk);
    if(ink)out.readerInk=ink;
    const views=cleanViews(v.views),bar=cleanBar(v.phoneBar);
    if(views)out.views=views;
    if(bar)out.phoneBar=bar;
    if(Array.isArray(v.order)){
        const order=[...new Set(v.order.filter(k=>tools.includes(k)))];
        for(const k of ['reading','bar'])if(!order.includes(k))order.push(k);
        if(v.order.includes('hub')&&!order.includes('auto'))order.splice(order.indexOf('bar'),0,'auto');
        out.order=order;
    }
    return out;
}
export function activeLook(p,time=new Date(),systemDark=false){
    if(p.auto==='off')return null;
    if(p.auto==='system')return systemDark?p.dark:p.light;
    const now=String(time.getHours()).padStart(2,'0')+':'+String(time.getMinutes()).padStart(2,'0');
    const am=p.morning,pm=p.evening;
    const isDay=am<pm?now>=am&&now<pm:now>=am||now<pm;
    return isDay?p.light:p.dark;
}
export function preferenceStore(account, compact, warn){
    const scope=keyRoot+'.'+hash(account);
    const slot=()=>compact.matches?'small':'desk';
    const flush=(k,v)=>{if(!write(k,v))warn('浏览器未能保存，本次调整仅在本页有效。')};
    const layouts={};
    for(const s of ['small','desk']){
        const k=scope+'.'+s,saved=read(k),paper=paperPrefs(saved);
        if(paper!==saved)flush(k,paper);
        layouts[s]=normalize(paper??paperPrefs(read('jiangting.reader.v1.'+s,{})));
        layouts[s].pageShade??=s==='desk';
    }
    const key=scope+'.profiles';
    const sanitize=arr=>Array.isArray(arr)?arr.filter(item=>typeof item?.name==='string'&&item.name.trim()&&validLayout(item.layout)).slice(0,12).map(item=>({
        name:item.name.trim().slice(0,28),layout:subset(normalize(item.layout,false)),theme:look(item.theme)?.id,
        cover:look(item.cover)?.id,star:item.star===true
    })):[];

    // Keep only reading and writing choices per role. Privacy and device controls
    // always remain per browser. Never store the role's literal name.
    const visual=new Set(['printLayouts','font','headingFont','quoteFont','asideFont','quote','aside','actors','texture','grain','letter','weight','title','align','art','paper','motion',
        'light','dark','auto','morning','evening','player','size','gap','line','margin','width','indent',
        'avatar','mode','prose','quietMeta','autoFocus','shortcuts','tint','plan',
        'finish','speed','pace','softRead','rhythm']);
    const subset=value=>Object.fromEntries(Object.entries(value).filter(([k])=>visual.has(k)));
    let profiles=sanitize(read(key,[]));
    let roleKey='',override=null,merged=null,scheme=null;
    function loadRole(){
        const c=ctx();
        const actor=c.groupId!=null&&c.groupId!==''?'g:'+c.groupId:c.characters?.[c.characterId]?.avatar;
        const next=actor?scope+'.role.'+hash(actor)+'.'+slot():'';
        if(next===roleKey)return false;
        roleKey=next;
        const saved=roleKey&&read(roleKey);
        const paper=paperPrefs(saved?.layout);
        if(paper!==saved?.layout)flush(roleKey,{...saved,layout:paper});
        override=paper?subset(normalize(paper,false)):null;
        scheme=override?look(saved.theme)?.id:null;
        merged=null;return true;
    }
    const get=()=>override?(merged??={...layouts[slot()],...override}):layouts[slot()];
    const saveRole=()=>{merged=null;flush(roleKey,{theme:scheme,layout:{...override,grainSet38:true}})};
    function link(value,theme){
        if(!roleKey)return;
        if(value){override=subset(get());scheme=look(theme)?.id;saveRole()}
        else{
            if(!forget(roleKey))warn('未能清除角色偏好。');
            override=scheme=merged=null;
        }
    }
    function set(value){
        let v=normalize(value);
        if(override){
            override=subset(v);saveRole();
            v={...Object.fromEntries(Object.entries(v).filter(([k])=>!visual.has(k))),...subset(layouts[slot()])};
        }
        layouts[slot()]=v;flush(scope+'.'+slot(),{...v,grainSet38:true});
    }
    // A visual preset must never turn draft retention back on.
    const apply=v=>set({...get(),...subset(v)});
    const shared=layout=>subset(layout);
    function validLayout(v){
        if(!v||typeof v!=='object'||Array.isArray(v))return false;
        const keys=Object.keys(normalize(v,false));
        return keys.some(k=>k!=='drafts');
    }
    function inspect(payload){
        const one=payload?.type==='jiangting-plan'&&payload.version===1;
        const bundle=payload?.type==='jiangting-reading'&&payload.version===2;
        if((!one&&!bundle)||!validLayout(payload.layout))throw Error('请选择星邪书房导出的方案文件。');
        const name=one&&typeof payload.name==='string'?payload.name.trim().slice(0,28):'';
        if(one&&(!name||!Object.keys(subset(normalize(payload.layout,false))).length))throw Error('这份方案缺少名称或排版内容。');
        return {one,name:name||'排版与方案合集',theme:look(payload.theme)?.id,cover:look(payload.cover)?.id,
            layout:one?subset(normalize(payload.layout,false)):shared(normalize(payload.layout,false)),
            profiles:one?[]:sanitize(payload.profiles)};
    }
    function saveProfiles(list){
        if(!write(key,list))throw Error('空间不足，未能保存方案。');
        profiles=list;
    }
    function saveItem(item,i=-1){
        const name=item.name.trim().slice(0,28);
        if(!name)throw Error('请填写方案名称。');
        if(profiles.some((e,n)=>n!==i&&e.name===name))throw Error('已有同名方案，请换个名称。');
        if(i<0&&profiles.length>=12)throw Error('最多保存 12 套方案，可先导出旧方案。');
        const next={...item,name,cover:look(item.cover)?.id,star:item.star===true};
        saveProfiles(i<0?[next,...profiles]:profiles.map((v,n)=>n===i?next:v));
    }
    return {scope,slot,get,loadRole,link,sanitizeProfiles:sanitize,
        target:()=>override?roleKey:scope+'.'+slot(),
        snapshot(){
            const id=this.target(),saved=get();
            return ()=>{if(id!==this.target())return false;set(saved);return true};
        },
        inspect,
        forRole:subset,canLink:()=>Boolean(roleKey),linked:()=>Boolean(override),
        scheme:()=>override&&scheme,
        switchScheme(id){if(override&&look(id)){scheme=id;saveRole()}},
        patch:partial=>set({...get(),...partial}),
        adjust:(id,partial)=>set({...get(),...adjustPrint(get(),id,partial)}),
        choosePrint:(id,mode,reset=false)=>set({...get(),...selectPrint(get(),id,mode,reset?null:undefined)}),
        replace:apply,
        resetType(){
            const clean={...get()};
            for(const k of ['font','headingFont','quoteFont','asideFont','size','line','gap','indent','width','margin','align','weight','letter','quote','aside','actors','title'])delete clean[k];
            set(clean);
        },
        list:()=>profiles,
        remember(name,theme,cover){
            saveItem({name,layout:shared(get()),theme:look(theme)?.id,cover});
        },
        revise(i,change){
            const item=profiles[i];if(!item)return;
            saveItem({...item,...change},i);
        },
        remove(i){saveProfiles(profiles.filter((v,n)=>i!==n))},
        single(i){
            const item=profiles[i];if(!item)throw Error('方案已变动。');
            return {type:'jiangting-plan',version:1,name:item.name,cover:item.cover,theme:item.theme,layout:publicFonts(subset(item.layout))};
        },
        collect(item,name){
            saveItem({name,cover:item.cover,theme:item.theme,layout:shared(normalize({...get(),...item.layout}))});
        },
        pack(theme){
            return {type:'jiangting-reading',version:2,theme:look(theme)?.id,layout:publicFonts(shared(get())),profiles:profiles.map(v=>({...v,layout:publicFonts(shared(v.layout))}))};
        },
        mergeProfiles(extra){
            const next=[...profiles];
            for(const item of extra){
                if(!next.some(p=>p.name===item.name)&&next.length<12)next.push({...item,layout:shared(item.layout)});
            }
            const count=next.length-profiles.length;
            if(count)saveProfiles(next);
            return count;
        },
        unpack(payload){
            const item=inspect(payload);
            const count=this.mergeProfiles(item.profiles);
            apply({...get(),...item.layout});
            return {theme:item.theme,count};
        }
    }
}
