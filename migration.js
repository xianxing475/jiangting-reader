import {byId,normalize,paperPrefs,ctx,bookKey,look,generating,clamp} from './state.js';
import {mergeStage,stageSettings} from './stage-data.js';
import {themeMemory} from './theme-memory.js';
import {cleanMemory} from './memory.js';
import {cleanBook} from './book.js';
import {cleanLibrary} from './bookplate.js';
import {colours} from './pigments.js';
import {node} from './ui.js';
import {action} from './dialogs.js';

const limit=16*1024*1024;
const id=/^[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=(s,max)=>typeof s==='string'?s.slice(0,max):'';
const list=(v,n,max)=>Array.isArray(v)?v.filter(s=>typeof s==='string').slice(0,n).map(s=>text(s,max)):[];
function clean(k,v,prefs){
    const [kind,token,slot]=k.split('.');
    if(k==='small'||k==='desk'){
        if(!object(v))return;
        return {...normalize(paperPrefs(v)),grainSet38:true};
    }
    if(k==='profiles'&&Array.isArray(v)){
        return prefs.sanitizeProfiles(v);
    }
    if(k==='pins'&&Array.isArray(v))return v.filter(x=>typeof x==='string'&&id.test(x)).slice(0,20000);
    if(k==='stars33'&&Array.isArray(v))return list(v,160,80);
    if(k==='library34'&&object(v))return cleanLibrary(v);
    if(/^cadence34\.(small|desk)$/.test(k)&&Number.isFinite(v))return clamp(v,-.18,.12);
    if(/^pins\.[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/.test(k)&&Array.isArray(v))return list(v,8,128);
    if(!object(v))return;
    if(k==='scene38'&&object(v))return stageSettings(v);
    if(k==='interface3')return {layout:['mobile','desktop'].includes(v.layout)?v.layout:'auto',
        icons:v.icons===true,pin:v.pin===true,lite:v.lite===true,frames:['light','off'].includes(v.frames)?v.frames:'auto'};
    if(k==='launcher32')return {left:!!v.left,y:Number.isFinite(v.y)?clamp(v.y,0,1):.64};
    if(k==='bridge32')return {byTheme:themeMemory(v.byTheme),classic:v.classic===true,mode:['tools','blend'].includes(v.mode)?v.mode:'off',
        data:colours(v.data),name:text(v.name,48),enabled:v.enabled===true,paperHost:text(v.paperHost,48)};
    if(k==='writing')return {pairs:Array.isArray(v.pairs)?v.pairs.slice(0,4).map(row=>list(row,3,20)):[],phrases:list(v.phrases,30,400)};
    if(/^keep3\.(small|desk)(\.fit)?$/.test(k))return {font:!!v.font,size:!!v.size,color:!!v.color};
    if(!id.test(token+'.'+slot))return;
    if(/^role\.[a-z0-9]+\.[a-z0-9]+\.(small|desk)$/.test(k)&&object(v.layout)){
        return {theme:look(v.theme)?.id,layout:{...prefs.forRole(normalize(paperPrefs(v.layout),false)),grainSet38:true}};
    }
    if(k!==kind+'.'+token+'.'+slot)return;
    if(kind==='draft'&&v.v===1&&typeof v.body==='string'&&v.body.trim()&&!v.body.trimStart().startsWith('/')&&v.body.length<=120000){
        const pos=i=>Number.isSafeInteger(i)?clamp(i,0,v.body.length):v.body.length;
        return {v:1,body:v.body,start:pos(v.start),end:pos(v.end),time:Number(v.time)||0};
    }
    if(kind==='book'&&Array.isArray(v.marks)&&Array.isArray(v.chapters)){
        const book=cleanBook(v);
        // Never opt another device into prompt changes through a backup.
        book.intelligence=cleanMemory(book.intelligence,true);
        if(book.division)book.division={...book.division,ai:false,smartLinked:false,note:''};
        const clip=r=>({uid:text(r.uid,80),id:r.id,stamp:text(r.stamp,60),origin:id.test(r.origin)?r.origin:undefined,fraction:clamp(Number(r.fraction)||0,0,1),
            segment:segment(r.segment),swipe:Number.isSafeInteger(r.swipe)?r.swipe:undefined,title:text(r.title,72),
            topic:['person','place','object','event','clue'].includes(r.topic)?r.topic:undefined,
            protectedKey:id.test(r.protectedKey)?r.protectedKey:undefined,done:r.done===true,updated:Number(r.updated)||0,quote:text(r.quote,4000),note:text(r.note,1200)});
        for(const key of ['archive','marks','chapters'])book[key]=book[key].map(clip);
        if(book.position){
            const p=book.position;
            book.position={id:p.id,stamp:text(p.stamp,60),code:text(p.code,60),swipe:Number.isInteger(p.swipe)?p.swipe:undefined,
                ratio:clamp(Number(p.ratio)||0,0,1),fraction:clamp(Number(p.fraction)||0,0,1),end:p.end===true,segment:segment(p.segment)};
        }
        book.cursors=book.cursors.map(c=>({code:text(c.code,60),fraction:clamp(c.fraction,0,1),segment:segment(c.segment),
            progress:Number.isFinite(c.progress)?clamp(c.progress,0,1):undefined}));
        return book;
    }
}
function segment(v){
    if(!Number.isSafeInteger(v?.i)||v.i<0||!Number.isFinite(v.offset))return;
    const t=v.point;
    return {i:v.i,key:text(v.key,60),offset:clamp(v.offset,-5,1),length:Number.isSafeInteger(v.length)?clamp(v.length,1,4000):undefined,
        point:Number.isSafeInteger(t?.at)?{at:t.at,check:text(t.check,60),lead:Number(t.lead)||0}:undefined};
}
function combine(name,old,extra){
    if(old==null)return extra;
    if(!object(old)&&!Array.isArray(old))return old;
    if(name==='pins'||name==='stars33')return Array.isArray(old)?[...new Set([...old,...extra])].slice(0,name==='pins'?20000:160):old;
    if(name==='library34')return {...old,entries:{...extra.entries,...old.entries}};
    if(name==='profiles'&&Array.isArray(old))return [...old,...extra.filter(v=>!old.some(o=>o?.name===v.name))].slice(0,12);
    if(!name.startsWith('book.'))return old;
    const out=cleanBook(old);
    out.division??=extra.division;
    if(extra.stage)out.stage=mergeStage(out.stage,extra.stage);
    if(extra.intelligence){
        const other=extra.intelligence;
        if(!out.intelligence)out.intelligence=other;
        else{
            const ours=out.intelligence,known=new Set(ours.batches.map(b=>b.ids.join('/')));
            for(const batch of other.batches){
                if(ours.batches.length>=ours.capacity||known.has(batch.ids.join('/')))continue;
                ours.batches.push(batch);
                known.add(batch.ids.join('/'));
            }
            ours.blocked=[...new Set([...other.blocked,...ours.blocked])].slice(-1000);
        }
    }
    for(const type of ['archive','marks','chapters','cursors']){
        const uid=r=>type==='cursors'?r.code:r.uid;
        const have=new Set(out[type].map(uid));
        for(const r of extra[type]){
            if(have.has(uid(r))||out[type].length>=(type==='cursors'?8:1000))continue;
            if(type==='chapters'&&out[type].some(x=>x.stamp===r.stamp))continue;
            have.add(uid(r));out[type].push(r);
        }
    }
    out.seconds=Math.max(out.seconds,extra.seconds);
    out.seen=Math.max(out.seen,extra.seen);
    out.position??=extra.position;
    for(const [d,t] of Object.entries(extra.days))out.days[d]=Math.max(out.days[d]||0,t);
    return cleanBook(out);
}
function checkbox(label,checked=false){
    const row=node('label','jt34-check'),box=node('input');box.type='checkbox';box.checked=checked;
    row.append(box,label);return {row,box};
}
export function inventory(records){
    const books=records.filter(([k])=>k.startsWith('book.')).map(([,v])=>v);
    const count=key=>books.reduce((n,v)=>n+v[key].length,0);
    const batches=books.flatMap(v=>v.intelligence?.batches||[]);
    const itemCount=batches.reduce((n,b)=>n+b.items.length,0);
    return books.length+' 篇进度 · '+count('chapters')+' 个章名 · '+count('marks')+' 枚书签 · '+
        count('archive')+' 条手记 · '+batches.length+' 批自动档案（'+itemCount+' 条原始记录，含候选历史）';
}
function download(payload){
    const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
    if(blob.size>limit)throw Error('文件过大，试试不含草稿。');
    const url=URL.createObjectURL(blob),a=node('a');a.href=url;
    a.download='星邪书房-私人备份-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function createMigration({pop,prefs,journal,downloads,fonts,enabled,composer,studio}){
    const prefix=prefs.scope+'.';
    return function open(){
        if(generating())return;
        const source=bookKey(prefs.scope,ctx());
        pop.open('backup','备份与迁移',(main,end,dispose)=>{
            let disposed=false,fileId=0;
            const hint=node('p','jt34-tip','用于自己的设备之间迁移。文件包含摘录、笔记、书单、常用语、人物设置和前文关联，请妥善保管。');
            const drafts=checkbox('包含本机草稿');
            const tip=node('small','jt34-locator','包含进度、目录、书签、档案、足迹、方案与设备偏好。原聊天、字体文件和风格原图不会打包。');
            const preview=node('section','jt34-incoming'),status=node('small','jt2-muted');status.setAttribute('role','status');
            const restore=action('合并到本机',commit,'jt2-filled');
            restore.hidden=true;
            const picker=node('input');picker.type='file';picker.accept='.json,application/json';picker.hidden=true;
            const read=action('选择备份',()=>picker.click(),'jt2-chipbtn','load');
            const save=action('导出备份',()=>exportData(),'jt2-filled','save');
            const line=node('div','jt34-meta');
            const opt=checkbox('导入草稿，保留本机已有草稿');
            const prefer=checkbox('用备份中的排版和设备偏好');
            const reset=action('撤销导入',undo,'jt2-link');reset.hidden=true;
            let pending=null,applied=null;
            const live=()=>!disposed&&enabled()&&source===bookKey(prefs.scope,ctx())&&!generating();
            dispose(()=>{disposed=true;pending=null;applied=null;fileId++});
            const writeOut=()=>{
                if(studio?.inFlight){status.textContent='智能请求还在处理中，请结束后再操作。';return false}
                const ok=composer.flush?.();
                journal.record();
                if(!journal.flush()||ok===false){
                    status.textContent='本机有记录尚未写入，已停止操作。请先释放空间再试，暂时不要刷新。';
                    return false;
                }
                return true;
            };
            function exportData(){
                if(!live())return;
                try{
                    if(!writeOut())return;
                    const records=[];
                    for(const k of Object.keys(localStorage)){
                        if(!k.startsWith(prefix))continue;
                        const name=k.slice(prefix.length);
                        if(name.startsWith('draft.')&&!drafts.box.checked)continue;
                        const value=clean(name,JSON.parse(localStorage.getItem(k)),prefs);
                        if(value!==undefined)records.push([name,value]);
                    }
                    const styles=downloads.list().map(r=>r.id);
                    download({type:'xingxie-private',version:1,records,styles,localFonts:fonts.list().length});
                    try{localStorage.setItem(prefix+'backupTime37',String(Date.now()))}catch{/* An optional timestamp must not mask a download. */}
                    status.textContent='已请求导出 · '+inventory(records);
                }catch{status.textContent='导出未完成，请检查本机存储和下载权限。'}
            }
            async function inspect(){
                const file=picker.files?.[0];picker.value='';if(!file)return;
                const token=++fileId;
                pending=null;preview.replaceChildren();restore.hidden=true;
                if(file.size>limit){status.textContent='请选择 16 MB 以内的书房备份。';return}
                try{
                    const packet=JSON.parse(await file.text());
                    if(!live()||token!==fileId)return;
                    if(packet?.type!=='xingxie-private'||packet.version!==1||!Array.isArray(packet.records)||packet.records.length>30000)throw Error();
                    const keys=new Set(),rows=[];
                    let conflicts=0,hasDraft=false,hasPrefs=false;
                    for(const pair of packet.records){
                        if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||keys.has(pair[0]))throw Error();
                        const [name,raw]=pair,v=clean(name,raw,prefs);
                        if(v===undefined)throw Error();
                        keys.add(name);rows.push([name,v]);
                        if(localStorage.getItem(prefix+name)!==null)conflicts++;
                        if(name.startsWith('draft.'))hasDraft=true;
                        if(isPreference(name))hasPrefs=true;
                    }
                    if(!rows.length)throw Error();
                    pending=rows;opt.box.checked=prefer.box.checked=false;
                    preview.append(node('h3','','导入预览'),node('p','',inventory(rows)),
                        node('small','jt34-tip',conflicts+' 项本机已有。合并新增条目，保留本机已有进度、同名方案与同一条笔记。足迹取较长时长。'));
                    if(hasPrefs)preview.append(prefer.row);
                    if(hasDraft)preview.append(opt.row);
                    const missing=list(packet.styles,12,32).filter(s=>look(s)?.extra&&!downloads.available(s));
                    if(missing.length)preview.append(node('small','jt34-tip','可按需重新下载「'+missing.map(s=>look(s).title).join('、')+'」。'));
                    if(packet.localFonts>0)preview.append(node('small','jt34-tip','本地字体需要在新设备上重新选择。'));
                    restore.hidden=false;status.textContent='尚未写入';preview.scrollIntoView({block:'nearest'});
                }catch{status.textContent='不是可用的私人备份。排版分享文件请从「我的方案」导入。'}
            }
            const isPreference=k=>/^(small|desk|role\.|interface3|scene38|bridge32|keep3\.|writing|launcher32|cadence34\.)/.test(k);
            function commit(){
                if(!pending||!live())return;
                const changes=[];
                try{
                    if(!writeOut())return;
                    for(const [name,v] of pending){
                        if(name.startsWith('draft.')&&!opt.box.checked)continue;
                        const k=prefix+name,old=localStorage.getItem(k);
                        const previous=old==null?null:JSON.parse(old);
                        let next=prefer.box.checked&&isPreference(name)?v:combine(name,previous,v);
                        if(name==='small'||name==='desk'){
                            next={...next};
                            for(const flag of ['drafts','keepTime','paceMemory']){
                                if(previous?.[flag]===false)next[flag]=false;
                            }
                        }
                        const value=JSON.stringify(next);
                        if(old===value)continue;
                        if(name.startsWith('book.')&&old!=null&&JSON.stringify(cleanBook(previous))===value)continue;
                        changes.push({k,old,value});
                    }
                    const written=[];
                    try{
                        for(const entry of changes){
                            localStorage.setItem(entry.k,entry.value);
                            written.push(entry);
                        }
                    }catch{
                        for(const row of written.reverse())put(row.k,row.old);
                        throw Error();
                    }
                    applied=changes;pending=null;journal.syncBook();
                    preview.replaceChildren(node('p','',changes.length?'已合并 '+changes.length+' 项。保存输入后刷新酒馆，使所有设备偏好和书架设置生效。':'没有新条目，本机记录已保留。'));
                    status.textContent='已完成';restore.hidden=true;reset.hidden=!changes.length;
                    read.disabled=save.disabled=!!changes.length;
                }catch{status.textContent='未能导入，请检查文件与浏览器空间。'}
            }
            function put(k,v){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
            function undo(){
                if(!applied||!live())return;
                if(studio?.inFlight||!journal.flush()||composer.flush?.()===false){status.textContent='请先完成请求或保存本机更改。';return}
                let skipped=0;
                try{
                    for(const {k,old,value} of applied.slice().reverse()){
                        if(localStorage.getItem(k)!==value){skipped++;continue}
                        put(k,old);
                    }
                    journal.syncBook();reset.hidden=true;read.disabled=save.disabled=false;
                    applied=null;preview.replaceChildren();
                    status.textContent=skipped?'已撤销，保留了 '+skipped+' 项后续改动。':'已撤销导入';
                }catch{status.textContent='撤销未完成，请检查浏览器空间。'}
            }
            picker.addEventListener('change',inspect);
            line.append(save,read);main.append(hint,tip,drafts.row,line,picker,preview);
            end.append(status,reset,restore);return save;
        });
    };
}
