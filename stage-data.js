// Serialized values are only identifiers, typed settings and validated short
// extracts. They never contain executable markup, selectors or image URLs.
import {hash,clamp} from './host.js';
import {stamp,transcript,readableText} from './transcript.js';
import {version} from './passage.js';
export const scenes={
    auto:'跟随剧情',clear:'平静',rain:'细雨',storm:'雷雨',snow:'飘雪',mist:'薄雾',candle:'烛光',
    bloom:'落花',firefly:'流萤',battle:'火星',dread:'墨影',stars:'星河',aurora:'极光'
};
export const times={auto:'跟随原文',dawn:'黎明',day:'白昼',dusk:'黄昏',night:'深夜'};
export const tones={plain:'平常',tender:'温柔',tense:'紧张',sad:'低落',wonder:'惊奇'};
export const props={letter:'信件',phone:'手机',news:'报纸',decree:'圣旨',identity:'证件',diary:'日记',tarot:'塔罗牌',photo:'照片'};
export const effects={off:'静态',glow:'微光',ink:'墨色',signal:'信号',soft:'呼吸'};
export const inks={rose:'胭脂',blue:'靛蓝',jade:'青玉',gold:'琥珀',plum:'藤紫',native:'原配'};
export const voices={inherit:'跟随对白',song:'宋体',sans:'黑体',kai:'楷体',mono:'等宽',fang:'仿宋',mashan:'马善政',longcang:'龙藏体',xiaowei:'小薇体'};
export const quotes={native:'原样',corner:'直角引号',double:'双层引号',bar:'竖线',dot:'圆点'};
export const ties={promise:'承诺',clue:'伏笔',place:'故地',item:'旧物',person:'重逢',line:'原句',manual:'手动关联'};
export const settingLabels={weather:'动态环境',objects:'剧情物品',echoes:'前文呼应',dialogue:'角色对白',compare:'候选对照',markers:'页边提示'};
export const plateNames={bloom:'花信',neon:'霓城',moon:'绯月',file:'案卷',cosmos:'星穹',chapel:'圣堂',summer:'夏日',tide:'潮汐',retro:'旧梦',dust:'荒原',aurora:'极光',white:'纯白'};
const fallback={day:'summer',night:'cosmos',lotus:'bloom',maple:'dust',bamboo:'tide',snow:'aurora',ink:'white',lamp:'retro'};
export const stylePlate=(id,dark=false)=>Object.hasOwn(plateNames,id)?id:Object.hasOwn(fallback,id)?fallback[id]:dark?'cosmos':'summer';
const assets=new Set([...Object.keys(props),...Object.keys(plateNames),'fiber','vellum','rain','frost']);
export const plate=id=>assets.has(id)?new URL('./plates/'+id+'.webp',import.meta.url).href:'';
export const token=v=>typeof v==='string'&&/^[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/.test(v);
export const label=(v,n=72)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069<>]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
export const choice=(values,v,def='')=>typeof v==='string'&&Object.hasOwn(values,v)?v:def;
const list=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
export function stageSettings(v){
    const s={enabled:v?.enabled!==false,intensity:Number.isFinite(v?.intensity)?clamp(Math.round(v.intensity),0,100):40,
        light:v?.light===true,motion:v?.motion!==false};
    for(const k of Object.keys(settingLabels))s[k]=v?.[k]!==false;
    return s;
}
const cached=new WeakMap();
export function visibleReply(m){
    return !!m&&!m.is_user&&!m.is_system&&transcript(m)&&typeof m.mes==='string'&&!!m.mes.trim();
}
export function storyKey(m){
    if(!m)return '';
    const v=version(m),last=cached.get(m);
    if(last&&last.text===m.mes&&last.name===m.name&&last.date===m.send_date&&last.swipe===v)return last.key;
    const key=hash([stamp(m),v,m.mes].join('\n'));
    cached.set(m,{text:m.mes,name:m.name,date:m.send_date,swipe:v,key});
    return key;
}
export const compactText=s=>String(s||'').replace(/[\s*_~#\x60]/gu,'');
export function sourceText(m){
    return visibleReply(m)?readableText(m).trim():'';
}
export function voiceProfile(v){
    return {name:label(v?.name,32),aliases:label(v?.aliases,100),
        color:choice(inks,v?.color,'native'),font:choice(voices,v?.font,'inherit'),
        quote:choice(quotes,v?.quote,'native'),effect:choice(effects,v?.effect,'off')};
}
export function sanitizeCue(v){
    if(!token(v?.key))return;
    const anchor=label(v.anchor,64);
    if(anchor.length<2)return;
    const cue={key:v.key,anchor,scene:choice(scenes,v.scene),time:choice(times,v.time),
        tone:choice(tones,v.tone),prop:choice(props,v.prop),speaker:label(v.speaker,32),quote:label(v.quote,100)};
    if(token(v.past)&&v.past!==v.key&&label(v.old,92)){
        cue.past=v.past;cue.old=label(v.old,92);cue.tie=choice(ties,v.tie,'clue');
    }
    return cue;
}
export function cueFrom(v,message,accessible,past=[]){
    if(!visibleReply(message))return;
    const out=sanitizeCue({...v,key:storyKey(message),past:undefined});
    if(!out||compactText(out.anchor).length<2||!compactText(accessible).includes(compactText(out.anchor)))return;
    if(!out.quote||!compactText(accessible).includes(compactText(out.quote)))out.speaker=out.quote='';
    const previous=Number.isInteger(v?.ref)?past[v.ref]:null;
    if(previous&&previous.key!==out.key){
        out.past=previous.key;out.old=label(previous.text,92);out.tie=choice(ties,v.tie,'clue');
    }
    return out;
}
export const cleanCues=(raw,max=60)=>list(raw,max).map(sanitizeCue).filter(Boolean);
export function cleanStage(raw){
    const v=raw||{};
    const out={scene:choice(scenes,v.scene,'auto'),time:choice(times,v.time,'auto'),
        pins:[...new Set(list(v.pins,500).filter(token))],
        cast:list(v.cast,60).map(voiceProfile).filter(p=>p.name),
        links:[],cues:cleanCues(v.cues),notes:[]};
    for(const link of list(v.links,160)){
        if(token(link?.from)&&token(link.to)&&link.to!==link.from&&label(link.old,92)&&label(link.anchor,64))
            out.links.push({from:link.from,to:link.to,old:label(link.old,92),anchor:label(link.anchor,64)});
    }
    for(const n of list(v.notes,40)){
        if(token(n?.key)&&label(n.text,92))out.notes.push({key:n.key,text:label(n.text,92)});
    }
    return out;
}
export function mergeStage(a,b){
    if(!a)return cleanStage(b);
    if(!b)return cleanStage(a);
    const out=cleanStage(a),incoming=cleanStage(b);
    const ids={pins:x=>x,cast:x=>x.name,links:x=>x.from+'/'+x.to+'/'+x.anchor,cues:x=>x.key+x.anchor,notes:x=>x.key+x.text};
    for(const [k,key] of Object.entries(ids)){
        const have=new Set(out[k].map(key));
        for(const v of incoming[k])if(!have.has(key(v))){out[k].push(v);have.add(key(v))}
    }
    return cleanStage(out);
}
export function changeStage(journal,patch){
    const {book,available}=journal.state();
    if(!available)return false;
    const before=book.stage;
    book.stage=cleanStage({...before,...patch});
    if(journal.flush(true))return true;
    book.stage=before;return false;
}
