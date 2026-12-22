import {ctx,analyze,transcript,stamp,locate,byId,generating} from './state.js';
import {ordinary} from './passage.js';
import {chapterPrompt,division} from './chapter-prompt.js';

// A swipe can swap send_date. Keep a separate first-swipe stamp for chapter
// overrides. Bookmarks and per-version reading positions keep their own identity.
export function chapterStamp(m){
    const first=m?.swipe_info?.[0]?.send_date;
    return first?stamp({name:m.name,is_user:m.is_user,send_date:first}):stamp(m);
}
export function locateChapter(chat,r){
    const match=m=>m&&(!r.stamp||stamp(m)===r.stamp||
        (r.origin&&chapterStamp(m)===r.origin)||
        m.swipe_info?.some?.(x=>x?.send_date&&stamp({name:m.name,is_user:m.is_user,send_date:x.send_date})===r.stamp));
    if(match(chat[r.id]))return r.id;
    const at=locate(chat,r);
    if(at>=0)return at;
    let found=-1;
    for(let i=0;i<chat.length;i++){
        if(match(chat[i])&&(found<0||Math.abs(r.id-i)<Math.abs(r.id-found)))found=i;
    }
    return found;
}
function numeral(n){
    if(n>9999)return String(n);
    const digit='零一二三四五六七八九';
    let out='',gap=false;
    for(let i=3;i>=0;i--){
        const d=Math.floor(n/10**i)%10;
        if(!d){if(out)gap=true;continue}
        if(gap)out+=digit[0];
        if(i!==1||d!==1||out)out+=digit[d];
        out+=['','十','百','千'][i];gap=false;
    }
    return out;
}
function caption(n,title){
    // Respect a number already supplied by an author. Never prefix it twice.
    const explicit=/^[【《「〈]?((?:第[零〇一二两三四五六七八九十百千万廿壹贰叁肆伍陆柒捌玖拾\d０-９]+[章节回卷幕篇集折场话部季])|(?:chapter|part|book)\s+(?:[ivxlcdm]+|\d+)\b)[】》」〉]?[\s：:·、.－—-]*(.*)$/i.exec(title);
    const serial=explicit?.[1]||'第'+numeral(n)+'章',name=explicit?explicit[2]:title;
    return {serial,name,display:name?serial+' · '+name:serial};
}
export function replyList(measurements,custom){
    const rows=[],named=new Map(custom.filter(r=>r.at>=0).map(r=>[r.at,r]));
    let n=0;
    for(let i=0;i<measurements.length;i++){
        const entry=measurements[i];
        if(!entry.reply)continue;
        const saved=named.get(i),title=saved?.title||entry.front||'';
        named.delete(i);
        rows.push({...saved,id:i,at:i,title,...caption(++n,title),chapter:n,front:entry.front});
    }
    // Legacy manual entries, including lost locations, stay editable.
    if(named.size||custom.some(r=>r.at<0)){
        rows.push(...named.values(),...custom.filter(r=>r.at<0));
        rows.sort((a,b)=>(a.at<0?Infinity:a.at)-(b.at<0?Infinity:b.at));
    }
    return rows;
}

const chapterClass='jt35-chapter';
function label(tag,cls,value){
    const el=document.createElement(tag);
    el.className=cls;el.textContent=value;return el;
}
export function chapterNode(r,style,compact=false){
    const box=document.createElement('div');
    box.className=chapterClass;
    box.setAttribute('role','heading');box.setAttribute('aria-level','2');
    box.setAttribute('aria-label',r.display);
    box.dataset.edition=style;
    box.dataset.layout=compact?'simple':'full';
    const number=label('span','jt35-serial',r.serial);
    const title=label('span','jt35-name',r.name||r.serial);
    if(!r.name)box.dataset.solo='';
    if(r.name)box.append(number);
    box.append(title);
    return box;
}
export function chapterStyle(settings){
    const b=document.body,ds=b.dataset;
    const compact=settings.view==='simple'||ds.jt2Mode==='talk'||ds.jt2Title!=='classic'||b.classList.contains('jt3-lite')||
        !b.classList.contains('jt2-standard')||b.classList.contains('jt33-fit');
    return {compact,style:compact?'plain':ds.jtPrint||'book'};
}
const root=':scope > .mes_block > .mes_text';
const rowFilter='.mes[is_user=false]:not(.smallSysMes,[hidden],[aria-hidden=true])';
const normalized=text=>text.trim().replace(/^(?:#{1,4}\s+)|\s+#+$/g,'').replace(/\s+/g,' ');
function leading(block){
    let first=block.firstElementChild;
    while(first&&(first.matches('details,[hidden],[aria-hidden=true],style,script,hr,br,.custom-dream-scene-bar,dream_scene,.status-bar,.status_bar')||
        first.matches('p:not([style],[class],[id])')&&!first.textContent.trim()&&!first.querySelector(':not(br)'))){
        first=first.nextElementSibling;
    }
    return first;
}
function simpleOpening(first){
    if(ordinary(first,false))return true;
    // ST's optional fade-in splits words into spans, including headings.
    // Permit just those native spans, never a link, widget or styled card.
    return first.matches(':not([hidden],[inert],[aria-hidden=true],[class],[id],[style],[data-jt2-ignore],[contenteditable],[onclick],[role],[data-action])')&&
        !!first.querySelector('span.text_segment')&&!first.querySelector(':not(span.text_segment,strong,b,em,i),[hidden],[inert],[aria-hidden=true],[id],[style],[data-jt2-ignore],[contenteditable],[onclick],[role],[data-action],[class]:not([class=text_segment])');
}
function printedHeading(block,front){
    if(!front)return;
    // Hide only a separate, plain opening heading, never a paragraph sharing
    // its first line with dialogue, a rich heading, card content or controls.
    const first=leading(block);
    if(!first||!first.matches('h1,h2,h3,h4,p')||!simpleOpening(first)||first.querySelector('br'))return;
    if(normalized(first.textContent)===normalized(front))return first;
}
function readable(block,first){
    if(!block||block.matches('[hidden],[aria-hidden=true],[data-jt2-ignore],[contenteditable]'))return false;
    for(const e of block.children){
        if(e===first||e.matches('[hidden],[aria-hidden=true],[data-jt2-ignore],[contenteditable]'))continue;
        if((ordinary(e,false)||e.matches('p[data-jt2-prose=paragraph]'))&&e.textContent.trim())return true;
        if(e.matches('article,section,div')&&e.querySelector('p[data-jt2-prose=paragraph]'))return true;
    }
    return false;
}

// A heading sits next to .mes_text. ST can safely replace the latter, and
// paragraph offsets, search results and the original message remain intact.
export function chapterPages({on,enabled,book,current,titles,anchor,settle,busy,notify,save}){
    const chat=byId('chat');
    let layout='',entries=new Map(),painted=new Map(),replacing=null;
    const settings=()=>book().division;
    const clearPrompt=chapterPrompt({on,notify,current:()=>current()?settings():null});
    const remove=item=>{
        if(!item)return;
        item.box.remove();
        item.source?.removeAttribute('data-jt35-source');
    };
    function clear(){
        headingWatch.disconnect();clearPrompt();replacing=pending=null;
        layout='';entries.clear();
        for(const item of painted.values())remove(item);
        painted.clear();
    }
    // Host pagination and render optimizers can rebuild whole .mes rows
    // without a message event. Observe only top-level replacements and
    // abbreviated source headings, never the streaming text subtree.
    const headingWatch=new MutationObserver(changes=>{
        if(!enabled()||!current()||!settings()?.enabled||generating())return;
        if(changes.some(r=>r.target!==chat||[...r.addedNodes,...r.removedNodes].some(el=>el.matches?.('.mes[mesid]'))))apply();
    });
    const include=()=>settings()?.enabled&&current()&&settings().view!=='list'&&
        !document.body.classList.contains('jt2-safe')&&
        (document.body.classList.contains('jt2-active')||document.body.classList.contains('jt33-fit'));
    // Only the last reply is changing. The index is rebuilt on the normal
    // message events. Until then use the very same parser and numbering.
    let pending=null;
    function liveEntry(id,message){
        const raw=String(message.mes??'');
        if(!raw.trim()||raw.trim()==='...')return;
        if(!pending||pending.message!==message||!raw.startsWith(pending.prefix)){
            const entry=analyze(message,id);
            // An opening line may be the entire response so far. Allow a
            // separate heading to take its final shape before paragraph one.
            if(!entry.reply&&!entry.front)return;
            pending=entry.reply&&entry.front&&raw.includes('\n')?{message,prefix:raw,front:entry.front}:null;
            return entryFor(id,entry.front);
        }
        return entryFor(id,pending.front);
    }
    function entryFor(id,front){
        const prior=entries.get(id),n=prior?.chapter||entries.size+1;
        const manual=replacing?.id===id?replacing.record.title:prior?.uid?prior.title:'';
        return {front,...caption(n,manual||front||'')};
    }
    function prepare(row,data,look,live){
        if(!row.matches(rowFilter))return;
        const id=Number(row.getAttribute('mesid')),message=data[id];
        if(!transcript(message)||message.is_user)return;
        const block=row.querySelector(root);
        if(!block)return;
        const existing=painted.get(row);
        if(block.querySelector('.edit_textarea'))return existing?.box.nextElementSibling===block?existing:null;
        const r=live?liveEntry(id,message):entries.get(id);
        if(!r)return;
        const source=printedHeading(block,r.front);
        if(!(live&&source)&&!readable(block,source))return;
        // Never hide rich content or a source shared with dialogue.
        if(r.front&&!source){
            const first=leading(block);
            if(first?.matches('h1,h2,h3,h4')||
                first?.matches('p')&&normalized(first.textContent).startsWith(normalized(r.front)))return;
        }
        const {style,compact}=look;
        const key=JSON.stringify([r.display,style,compact]);
        const reuse=existing?.key===key&&existing.box.nextElementSibling===block;
        if(reuse&&existing.source===source&&(!source||source.hasAttribute('data-jt35-source')))return existing;
        return {source,box:reuse?existing.box:chapterNode(r,style,compact),key,block};
    }
    function commit(row,next){
        const old=painted.get(row);
        if(old===next)return;
        if(old?.box!==next?.box)old?.box.remove();
        if(old?.source!==next?.source)old?.source?.removeAttribute('data-jt35-source');
        if(!next){painted.delete(row);return}
        if(next.box.nextElementSibling!==next.block)next.block.before(next.box);
        next.source?.setAttribute('data-jt35-source','');
        painted.set(row,next);
    }
    function stream(row){
        if(!enabled()||!include())return;
        const data=ctx().chat;
        if(Number(row.getAttribute('mesid'))!==data.length-1)return;
        commit(row,prepare(row,data,chapterStyle(settings()),true));
    }
    function apply(){
        if(!enabled())return;
        const show=include();
        if(!show&&!painted.size)return;
        const look=chapterStyle(settings()||{}),data=ctx().chat;
        const working=generating(),next=new Map();
        if(show)for(const row of chat.children){
            const live=working&&Number(row.getAttribute('mesid'))===data.length-1;
            const item=prepare(row,data,look,live);
            if(item)next.set(row,item);
        }
        const changed=painted.size!==next.size||Array.from(next).some(([row,item])=>painted.get(row)!==item);
        const at=changed&&!busy()&&!working&&current()?anchor(true):null;
        headingWatch.disconnect();
        if(show)headingWatch.observe(chat,{childList:true});
        for(const row of painted.keys())if(!next.has(row))commit(row,null);
        for(const [row,item] of next){
            commit(row,item);
            if(item.source?.parentElement)headingWatch.observe(item.source.parentElement,{childList:true});
        }
        if(at)settle(at);
    }
    function sync(force=false){
        const config=settings()||{};
        const d=document.body.dataset;
        const next=[config.enabled,config.view,d.jtPrint,d.jt2Title,d.jt2Mode,d.jt2Prose,
            document.body.classList.contains('jt3-lite'),document.body.classList.contains('jt2-standard'),
            document.body.classList.contains('jt33-fit')].join('/');
        if(!force&&layout===next)return;
        layout=next;
        if(force||!config.enabled){
            entries=config.enabled?new Map(titles().filter(r=>r.chapter).map(r=>[r.at,r])):new Map();
        }
        apply();
    }
    function configure(value){
        if(!current())return false;
        const original=book().division;
        book().division=division(value);
        if(!save()){book().division=original;return false}
        clearPrompt();sync(true);
        return true;
    }
    // On continuation ST may change even the first swipe timestamp. A manual
    // name follows only the specific turn being continued or regenerated.
    on('GENERATION_AFTER_COMMANDS',(type,options,dry)=>{
        if(dry)return;
        pending=replacing=null;
        if(!current()||!['regenerate','continue','swipe'].includes(type)||!book().chapters.length)return;
        const rows=ctx().chat,id=rows.length-1,m=rows[id];
        if(!m||m.is_user||m.is_system)return;
        const record=book().chapters.find(r=>locateChapter(rows,r)===id);
        if(record)replacing={id,record,story:book(),previous:rows[id-1],name:m.name};
    });
    function followReplacement(id,type){
        const last=replacing;
        if(!last||!current()||last.story!==book()||last.id!==Number(id)||!book().chapters.includes(last.record))return;
        const rows=ctx().chat,m=rows[id];
        if(!m?.mes?.trim()||m.mes.trim()==='...'||rows[id-1]!==last.previous||m.name!==last.name||m.is_user||m.is_system||type==='first_message')return;
        replacing=null;
        last.record.stamp=stamp(m);last.record.origin=chapterStamp(m);
        save();
    }
    on('MESSAGE_RECEIVED',followReplacement);
    // During streaming ST can announce the end before MESSAGE_RECEIVED.
    // Rebind only a completed turn in the same place and the same book.
    on('GENERATION_ENDED',()=>{
        if(replacing)followReplacement(replacing.id);
        pending=replacing=null;
    });
    for(const event of ['GENERATION_STOPPED','CHAT_CHANGED'])on(event,()=>{pending=replacing=null});
    on('MORE_MESSAGES_LOADED',()=>{if(enabled()&&current()&&settings()?.enabled)apply()});
    return {clear,sync,configure,stream};
}
