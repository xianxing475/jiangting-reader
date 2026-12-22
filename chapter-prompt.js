// One short instruction on the host's normal generation. No completion request,
// saveChat call, character changes or copy of any message text.
import {ctx} from './state.js';

export const voices=[
    ['auto','智能适配','与正文的语气和时代相合，取一个具体意象'],
    ['poem','文艺诗意','用一个画面或意象含蓄点题'],
    ['couplet','古典章回','用上下两句各五至七字的对仗短句'],
    ['mystery','悬疑推理','借一个细节设悬念，不揭示真相'],
    ['light','轻小说','像轻小说的小标题，口吻轻快自然'],
    ['brief','极简意境','只取二至四字，凝练有余味'],
    ['cinema','电影叙事','借场景、时间或镜头取名，简洁鲜明'],
    ['custom','自定义','']
];
export function division(raw){
    const enabled=raw?.enabled===true;
    const ai=enabled&&raw?.ai===true;
    return {enabled,ai,
        // Only a title option enabled by smart mode follows it back to normal.
        ...(ai&&raw?.smartLinked===true?{smartLinked:true}:{}),
        ...(!ai&&raw?.declined===true?{declined:true}:{}),
        view:['simple','list'].includes(raw?.view)?raw.view:'ornament',
        voice:voices.some(([id])=>id===raw?.voice)?raw.voice:'auto',
        note:typeof raw?.note==='string'?raw.note.slice(0,160):''};
}
export function instruction(settings){
    const {voice,note}=division(settings);
    // Prompt strings pass through ST's macro expander. Accept plain directions only.
    const style=voices.find(([id])=>id===voice)[2]||cleanNote(note)||voices[0][2];
    const length=voice==='custom'?'':voice==='brief'?'2～4 字':voice==='couplet'?'10～14 字':'4～12 字';
    return '本次若写剧情，请在正文开头用一行 Markdown 二级标题，格式为「## 章名」，空一行再写正文。若有必需的开场信息栏，章名放在信息栏之后、第一段剧情之前。把章名换成贴合本段的'+length+'标题，'+style+'。不加编号，不剧透，避免重复。已有标题不再另加。保留原有角色、格式和状态栏要求，格式冲突时省略标题。';
}
export function cleanNote(note){
    return note.replace(/[{}<>[\]\u0000-\u001f\u007f]/gu,' ').replace(/\s+/g,' ').trim();
}
const slot='jiangting_study_chapter';
export function chapterPrompt({on,current,notify}){
    let pending=null,warning=false;
    function clear(){
        const mark=pending;pending=null;
        if(!mark)return;
        clearTimeout(mark.timer);
        // Other plugins may reset the prompt table or take ownership of a slot.
        if(mark.table[slot]===mark.entry)delete mark.table[slot];
    }
    function prepare(type,options={},dry=false){
        clear();
        const settings=current();
        if(!settings?.enabled||!settings.ai||!['normal','swipe','regenerate',undefined].includes(type)||
            options?.quiet_prompt||options?.quietImage||options?.signal?.aborted)return;
        const c=ctx();
        if(!dry&&c.onlineStatus==='no_connection')return;
        if(typeof c.setExtensionPrompt!=='function'||!c.extensionPrompts||Object.hasOwn(c.extensionPrompts,slot)){
            if(!warning&&!dry){warning=true;notify('酒馆没有可用的起名接口，本次沿用自动编号。')}
            return;
        }
        try{
            // IN_CHAT, one message back, SYSTEM. Also count it in ST's own
            // normal prompt preview. Never opt into world-info scanning.
            c.setExtensionPrompt(slot,instruction(settings),1,1,false,0);
            const table=c.extensionPrompts,entry=table[slot];
            if(!entry)return;
            pending={table,entry,timer:setTimeout(clear,90000)};
        }catch{
            if(!warning&&!dry){warning=true;notify('未能附加起名提示，本次沿用自动编号。')}
        }
    }
    on('GENERATION_STARTED',clear);
    on('GENERATION_AFTER_COMMANDS',prepare);
    for(const event of ['GENERATE_AFTER_DATA','GENERATION_STOPPED','GENERATION_ENDED','CHAT_CHANGED','GROUP_WRAPPER_FINISHED'])on(event,clear);
    return clear;
}
