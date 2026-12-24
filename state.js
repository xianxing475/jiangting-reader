import {cleanPrints,adjustPrint,selectPrint} from './press.js';
import { looks } from './palettes.js';
import {faces,fontRoles} from './collection.js';
const fontIds=faces.map(f=>f.id);

export const keyRoot = 'jiangting.study.v2';
export const look = id => looks.find(p => p.id === id);
export const clamp = (n,min,max) => Math.max(min, Math.min(max,n));
export let byId = id => document.getElementById(id);
export function bindHost(lookup){byId=lookup}
export const ctx = () => globalThis.SillyTavern.getContext();
export const generating = () => document.body.dataset.generating === 'true' || (byId('mes_stop') && getComputedStyle(byId('mes_stop')).display !== 'none');
export const tools = ['shelf','toc','marks','reading','night','auto','focus','bar'];
export const defaults = ['shelf','toc','marks','reading','auto','focus','bar'];
export const range = {
    size:[14,32,.5], line:[1.4,2.6,.05], gap:[0,2,.05], width:[560,1240,10], margin:[10,56,1],
    letter:[0,.18,.01], opacityMega:[45,100,5],grain:[0,100,5], weight:[300,700,100], speed:[6,84,2]
};
const enums = {
    motionUI:['full','soft','off'], immersion:['normal','mega'],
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
const bools = ['indent','quote','aside','actors','motion','resume','dockNative','toolFold','readout',
    'maskFloat','hideIme','focusMotion','drafts','selection','avatar','autoFocus','finish','quietMeta','safeTouch','softRead','smartFollow','quietWrite','rhythm','paceMemory','keepTime'];
export const defaultGrain=15;
const actualDefault = {
    tint:'native',plan:'custom',pace:'manual',softRead:true,
    texture:'match',immersion:'normal',maskFloat:true,hideIme:true,opacityMega:95,focusMotion:true,motionUI:'full',smartFollow:true,quietWrite:true,rhythm:false,paceMemory:false,keepTime:true,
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
    const layouts=cleanPrints(v.printLayouts,normalize);
    if(layouts)out.printLayouts=layouts;
    // Import both global and per-character switches from 2.2.1.
    if(!enums.prose.includes(v.prose)&&typeof v.cardSafe==='boolean')out.prose=v.cardSafe?'card':'smart';
    for(const k of bools)if(typeof v[k]==='boolean')out[k]=v[k];
    // A user who disabled the former "selection" switch keeps the system menu.
    if(!enums.selectionMenu.includes(v.selectionMenu)&&typeof v.selection==='boolean')out.selectionMenu=v.selection?'study':'native';
    if(out.selectionMenu)out.selection=out.selectionMenu!=='native';
    for(const k of ['morning','evening'])if(typeof v[k]==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v[k]))out[k]=v[k];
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
export function preferenceStore(account, compact, warn){
    const scope=keyRoot+'.'+hash(account);
    const slot=()=>compact.matches?'small':'desk';
    const layouts={};
    for(const s of ['small','desk']){
        const old=read('jiangting.reader.v1.'+s,{});
        layouts[s]=normalize(read(scope+'.'+s,old));
    }
    const key=scope+'.profiles';
    const sanitize=arr=>Array.isArray(arr)?arr.filter(item=>typeof item?.name==='string'&&item.name.trim()&&validLayout(item.layout)).slice(0,12).map(item=>({
        name:item.name.trim().slice(0,28),layout:subset(normalize(item.layout,false)),theme:look(item.theme)?.id,
        cover:look(item.cover)?.id,star:item.star===true
    })):[];

    const flush=(k,v)=>{if(!write(k,v))warn('浏览器未能保存，本次调整仅在本页有效。')};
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
        override=saved?.layout?subset(normalize(saved.layout,false)):null;
        scheme=override?look(saved.theme)?.id:null;
        merged=null;return true;
    }
    const get=()=>override?(merged??={...layouts[slot()],...override}):layouts[slot()];
    const saveRole=()=>{merged=null;flush(roleKey,{theme:scheme,layout:override})};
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
        layouts[slot()]=v;flush(scope+'.'+slot(),v);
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
            return {type:'jiangting-plan',version:1,name:item.name,cover:item.cover,theme:item.theme,layout:subset(item.layout)};
        },
        collect(item,name){
            saveItem({name,cover:item.cover,theme:item.theme,layout:shared(normalize({...get(),...item.layout}))});
        },
        pack(theme){
            return {type:'jiangting-reading',version:2,theme:look(theme)?.id,layout:shared(get()),profiles:profiles.map(v=>({...v,layout:shared(v.layout)}))};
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
// Keep the original database version and 'current' key readable by older clients.
// Only inactive files have a second key. The index and the swap commit atomically.
function fontData(database,request,write=false){
    return new Promise((resolve,reject)=>{
        const open=indexedDB.open(database,1);
        open.onupgradeneeded=()=>open.result.createObjectStore('font');
        open.onerror=()=>reject(open.error);
        open.onblocked=()=>reject(new Error('busy'));
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('font',write?'readwrite':'readonly');
            let result;
            tx.oncomplete=()=>{db.close();resolve(result?.())};
            tx.onabort=()=>{db.close();reject(tx.error||new Error('quota'))};
            try{result=request(tx.objectStore('font'))}catch(err){tx.abort();reject(err)}
        };
    });
}
export function fontStore(scope,onChange,alert){
    let face=null,active=null,file=null,items=[],ticket=0,disposed=false,queue=Promise.resolve();
    const flag=scope+'.font',indexKey='library33';
    const describe=f=>({id:hash([f.name,f.size,f.lastModified].join('/')),name:f.name,size:f.size});
    const key=id=>'face:'+id;
    class FontError extends Error{}
    async function readFont(f){
        if(!f?.size)throw new FontError('文件为空或不可用，请下载到本机后重选。');
        if(f.size>48*1024*1024)throw new FontError('字体超过 48 MB，请选择小一些的文件。');
        // Some mobile document providers expose a temporary file or omit Blob.arrayBuffer.
        try{return await f.arrayBuffer()}catch{
            try{
                return await new Promise((resolve,reject)=>{
                    const reader=new FileReader();
                    reader.onload=()=>resolve(reader.result);
                    reader.onabort=reader.onerror=()=>reject(reader.error);
                    reader.readAsArrayBuffer(f);
                });
            }catch{throw new FontError('无法读取文件，请先保存到本机「下载」再导入。')}
        }
    }
    async function decode(bytes,name='JiangtingStudyLocal'){
        const tag=String.fromCharCode(...new Uint8Array(bytes,0,Math.min(4,bytes.byteLength)));
        const type=new Map([['\x00\x01\x00\x00','ttf'],['true','ttf'],['OTTO','otf'],['ttcf','collection'],['wOFF','woff'],['wOF2','woff2']]).get(tag);
        if(!type){
            if(tag.startsWith('PK'))throw new FontError('这是压缩包，请解压后选择里面的字体文件。');
            throw new FontError('未识别到字体，请选择 TTF、OTF、WOFF、WOFF2 或字体合集。');
        }
        if(bytes.byteLength<12||((type==='woff'||type==='woff2')&&new DataView(bytes).getUint32(8)>bytes.byteLength))
            throw new FontError('字体文件不完整，请重新下载后导入。');
        if(!globalThis.FontFace||!document.fonts?.add)throw new FontError('当前浏览器不支持本地字体，请换用新版浏览器。');
        try{return await new FontFace(name,bytes).load()}catch{
            // Use the browser's URL loader on engines that reject binary FontFace sources.
            let url;
            try{
                url=URL.createObjectURL(new Blob([bytes],{type:'font/'+type}));
                return await new FontFace(name,'url("'+url+'")').load();
            }catch{
                throw new FontError(type==='collection'?'浏览器无法打开这套字体合集，请改用单独的 TTF 或 OTF。':'浏览器无法解析该字体，请重新下载或换一个版本。');
            }finally{if(url)URL.revokeObjectURL(url)}
        }
    }
    const load=async(f,name)=>decode(await readFont(f),name);
    function replace(next,item,source){
        if(face)document.fonts.delete(face);
        face=next;active=item;file=source;
        if(face)document.fonts.add(face);
    }
    function enqueue(run){
        const task=queue.then(()=>{if(!disposed)return run()});
        queue=task.catch(()=>{});
        return task;
    }
    const readFile=id=>id===active?.id?Promise.resolve(file):fontData(scope,store=>{
        const value=store.get(key(id));return ()=>value.result;
    });
    async function restore(){
        const id=++ticket;
        try{
            const saved=read(flag);
            let result=saved===false?{}:await fontData(scope,store=>{
                const value=store.get('current'),index=store.get(indexKey);
                return ()=>({file:value.result,index:index.result});
            });
            if(!result.file&&saved===null&&read('jiangting.reader.v1.hasFont')===1){
                result.file=await fontData('jiangting.reader.v1',store=>{const op=store.get('current');return ()=>op.result});
            }
            if(disposed||ticket!==id)return;
            const list=Array.isArray(result.index)?result.index.filter(v=>v&&typeof v.name==='string'&&/^[a-z0-9]+[.][a-z0-9]+$/.test(v.id)):[];
            items=list;
            if(!result.file)return;
            const item=describe(result.file);
            items=[item,...items.filter(v=>v.id!==item.id)];
            const loaded=await load(result.file);
            if(!disposed&&ticket===id){replace(loaded,item,result.file);onChange(false)}
        }catch{if(!disposed&&ticket===id)alert('本地字体无法恢复，文件仍保存在此设备。')}
    }
    async function choose(source,picked='font',importing=false){
        const id=++ticket;
        let next;
        if(file&&file===source){onChange(picked);return}
        try{
            const bytes=await readFont(source);
            // Store a self-contained copy, independent of the file picker and its permissions.
            if(importing)source=new File([bytes],source.name||'本地字体',{type:source.type,lastModified:source.lastModified});
            next=await decode(bytes);
        }catch(e){
            if(!disposed&&id===ticket)alert(e instanceof FontError?e.message:'无法读取字体，请保存到本机后重试。');
            return;
        }
        if(disposed||id!==ticket)return;
        const item=describe(source),list=[item,...items.filter(v=>v.id!==item.id)];
        try{
            await fontData(scope,store=>{
                if(file&&active.id!==item.id)store.put(file,key(active.id));
                store.put(source,'current');store.delete(key(item.id));store.put(list,indexKey);
            },true);
            write(flag,true);
        }catch(e){
            // A failed swap must not replace the last usable saved font.
            if(!disposed)alert(e.name==='QuotaExceededError'?'本机空间不足，请释放空间后重试。':'无法保存字体，请检查浏览器的站点存储权限和可用空间。');
            return;
        }
        if(disposed||id!==ticket)return;
        items=list;replace(next,item,source);
        try{onChange(picked)}catch{alert('字体已保存，应用失败，请刷新后在「更多字体」中重选。');return}
        if(importing)alert('已导入并应用本地字体。');
    }
    async function remove(id){
        if(!id||!items.some(i=>i.id===id))return;
        const next=items.filter(i=>i.id!==id),swap=id===active?.id;
        try{
            const other=swap&&next[0]?await readFile(next[0].id):null;
            if(swap&&next[0]&&!other)throw Error('missing');
            const loaded=other?await load(other):null;
            if(disposed)return;
            await fontData(scope,store=>{
                if(swap){
                    if(other){store.put(other,'current');store.delete(key(next[0].id))}
                    else store.delete('current');
                }
                store.delete(key(id));store.put(next,indexKey);
            },true);
            if(disposed)return;
            items=next;
            if(swap){replace(loaded,next[0]||null,other);write(flag,!!other)}
            onChange(false);
        }catch{if(!disposed)alert('移除失败，字体库未变。')}
    }
    return {
        get name(){return active?.name||''},
        get current(){return active?.id},
        list:()=>items.slice(),
        restore:()=>enqueue(restore),add:(f,role='font')=>enqueue(()=>choose(f,role,true)),
        pick:id=>enqueue(async()=>{
            if(!items.some(i=>i.id===id))return;
            try{await choose(await readFile(id))}catch{alert('此字体在本机不可用。')}
        }),
        preview:async id=>items.some(i=>i.id===id)?load(await readFile(id),'JiangtingStudyPreview'):null,
        remove:(id=active?.id)=>enqueue(()=>remove(id)),
        dispose(){disposed=true;++ticket;replace(null,null,null);items=[]}
    };
}
export function bookKey(scope,c){
    const chat=c.getCurrentChatId?.()||c.chatId;
    const actor=c.groupId!=null && c.groupId!==''?'g:'+c.groupId:c.characters?.[c.characterId]?.avatar;
    if(!actor||!chat)return null;
    return scope+'.book.'+hash(JSON.stringify([actor,chat]));
}
// Both hosts emit this after reloading the current chat. Identify the renamed
// file by its event, including when it isn't the conversation on screen.
export function renamedBooks(scope,event){
    const key=file=>typeof file==='string'&&bookKey(scope,{
        groupId:event.groupId,characterId:0,characters:[{avatar:event.avatarId}],
        chatId:file.replace(/\.jsonl$/i,'')
    });
    const from=key(event?.oldFileName),to=key(event?.newFileName);
    return from&&to&&from!==to?{from,to}:null;
}
export const readingPercent=ratio=>ratio>=1?100:Math.min(99,Math.round(100*clamp(ratio,0,1)));
export function stamp(m){
    if(!m)return '';
    // A send time normally survives edits, alternate swipes and message renumbering.
    return hash([m.send_date||String(m.mes||'').slice(0,90),m.name,m.is_user?1:0].join('\t'));
}
export function locate(chat,mark){
    if(!mark||!chat?.length)return -1;
    const n=Number(mark.id);
    if(chat[n]&&(!mark.stamp||mark.stamp===stamp(chat[n])))return n;
    if(!mark.stamp)return -1;
    let nearest=-1,delta=Infinity;
    for(let i=0;i<chat.length;i++){
        if(mark.stamp===stamp(chat[i])&&Math.abs(i-n)<delta){nearest=i;delta=Math.abs(i-n)}
    }
    return nearest;
}
// SillyTavern uses is_system for two different things: system records and
// ordinary messages excluded from the model by /hide. Only the latter are
// part of the local reading history. Never change the flag on the host.
const nonStory=new Set(['comment','narrator','system','generic','assistant_note','assistant_message','welcome','help','welcome_prompt','slash_commands','formatting','hotkeys','macros','empty']);
export function transcript(m){
    if(!m||m.extra?.isSmallSys||m.extra?.uses_system_ui||m.extra?.tool_invocations)return false;
    const type=m.extra?.type;
    if(nonStory.has(type)||m.name==='SillyTavern System'||m.force_avatar==='img/five.png')return false;
    if(!m.is_system||m.is_user)return true;
    // Plain greetings and older imports may have no swipe or API metadata.
    return !!m.name&&(!type||type==='character'||type==='assistant'||
        !!m.original_avatar||!!m.swipes?.length||!!m.extra?.api);
}
export const hiddenTurn=m=>!!m?.is_system&&transcript(m);
export const readableTurn=m=>!!m&&!m.extra?.isSmallSys&&(!m.is_system||transcript(m));
// Only index the actual message text. Exclude code, fenced cards and hidden reasoning.
const chapter=/^(?:[【《「〈]?第[零〇一二两三四五六七八九十百千万廿壹贰叁肆伍陆柒捌玖拾\d０-９]+[章节回卷幕篇集折场话部季]|(?:序章|楔子|终章|尾声|引子|后记|番外|卷[一二三四五六七八九十\d]+)(?:$|[\s·、:：—【「])|(?:chapter|part|book|prologue|epilogue)\s+(?:\d+|[ivxlcdm]+)\b)/i;
export function analyze(m,id){
    // Preserve pre-existing visible headings (including narrated sections)
    // in manual mode, without making them role replies or archive sources.
    if(!readableTurn(m))return {titles:[],words:0};
    const s=readableText(m);
    return analyzeText(s,m,id);
}
export function readableText(m){
    const raw=String(m.mes??'');
    const s=raw
        .replace(/<!--[\s\S]*?(?:-->|$)/g,'\n')
        .replace(/(?:^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n[ \t]*\1[^\n]*|$)/g,'\n')
        .replace(/<(script|style|iframe|think|thinking|reasoning|simple_thinking|dream_scene|dream_parallel_event|dream_rpg|details|pre|code|svg|canvas|form|select|button|statusbar|status_bar|status|updatevariable|variableupdate|statebar|metadata|summary)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
        .replace(/<(div|span|section|aside|p|header|footer|h[1-6])\b(?=[^>]*(?:\shidden\b|aria-hidden=["']?true|data-jt2-ignore|display\s*:\s*none|visibility\s*:\s*hidden|(?:class|id)=["'][^"']*(?:status-?bar|status[_-]?panel|hud|mvu|custom-dream-scene-bar|状态栏)))[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
        .replace(/<h[1-4]\b[^>]*>/gi,'\n## ').replace(/<\/(?:h[1-4]|p)>|<br\s*\/?>/gi,'\n')
        .replace(/<[^>\n]{1,1500}>/g,'').replace(/\{\{[^}]{0,2000}\}\}|!\[[^\]]*\]\([^)]*\)/g,'');
    return s;
}
function analyzeText(s,m,id){
    const titles=[];
    let first=true,front='',hasBody=false;
    if(!m.is_user)for(const line of s.split(/\r?\n/)){
        const trimmed=line.trim();
        // Card scene headers and horizontal dividers can precede the actual
        // opening line. Don't search past a real sentence for a later subtitle.
        if(!trimmed||/^(?:[-*_~＝=─—]\s*){3,}$/.test(trimmed))continue;
        const lead=first;first=false;
        if(trimmed.length>112){hasBody=true;continue}
        const md=/^#{1,4}\s+/.test(trimmed);
        const title=trimmed.replace(/^#{1,4}\s+|\s+#+$/g,'').replace(/[*_`]/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').trim();
        const shortBold=lead&&/^(?:\*\*|__)[^*_]{2,24}(?:\*\*|__)$/.test(trimmed)&&
            !/[“”「」『』"'。！？!?,，：:…]/.test(title)&&!md;
        if(shortBold&&title)front=title;
        if(title&&(md||(title.length<67&&chapter.test(title)&&!/[。！？!?]$/.test(title)))){
            if(lead)front=title.slice(0,90);
            titles.push({id,title:title.slice(0,90),part:titles.length});
            if(titles.length>=40)break;
        }else if(/[\p{L}\p{N}]/u.test(trimmed))hasBody=true;
    }
    const words=s.replace(/[\s\p{P}\p{S}\p{C}]/gu,'').length;
    const reply=hasBody&&words>0&&!m.is_user&&transcript(m);
    return {titles,words,front,reply};
}

