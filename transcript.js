import {clamp,hash} from './host.js';
import {stripExtras} from './plain-text.js';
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
    return stripExtras(String(m?.mes??''));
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
