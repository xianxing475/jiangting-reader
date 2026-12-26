import {byId,ctx} from './host.js';
import {bodyText,ordinary,wordsOf} from './passage.js';
import {compactText,storyKey,visibleReply,label,sourceText} from './stage-data.js';

// The last affirmative mention wins. A forecast, a simile or '雨停了' should
// not make rain start. Never use text which has yet to enter the read area.
const weather=[
    ['clear',/雨停|雪停|放晴|云开|雾散|天气晴朗|风平浪静|烛火熄灭|雨过天晴|恢复平静|收剑入鞘/gu],
    ['stars',/星空|满天星|星河|流星|繁星|银河|星光|夜空/gu],
    ['firefly',/萤火虫|流萤|萤光|点点萤火/gu],
    ['bloom',/桃花|樱花|蔷薇|落英|花瓣|花雨|花开|玫瑰/gu],
    ['mist',/晨雾|浓雾|薄雾|云雾|雾气|烟霭|起雾|白雾/gu],
    ['candle',/烛光|烛火|篝火|灯芯|蜡烛|火炉|油灯|一盏灯|烛台/gu],
    ['rain',/细雨|下起了?雨|雨[幕点声滴丝水夜珠势]|落雨|小雨|大雨|骤雨|淅沥|雨越下越大|雨打|雨落|雨中|正下着雨|飘雨/gu],
    ['storm',/雷雨|惊雷|雷鸣|雷声|闪电|暴雨|霹雳|电闪雷鸣/gu],
    ['snow',/飞雪|雪[花夜地山片幕原景]|大雪|飘雪|风雪|冰霜|下起了?雪|落雪|白雪|霜花/gu],
    ['battle',/刀光|枪响|拔剑|交锋|战斗|剑气|硝烟|炮火|刀剑相撞|战火|火星四溅|爆炸声/gu],
    ['dread',/毛骨悚然|阴森|恐怖|诡异|鬼影|惊恐|不寒而栗|恐惧|脊背发凉/gu],
    ['aurora',/极光|北极光|光带掠过夜空/gu]
];
const hours=[['dawn',/日出|天亮|破晓|黎明|晨光|清晨|拂晓|朝霞|天边泛白/gu],
    ['day',/白昼|上午|午后|正午|阳光|日光|白天|午间|晌午/gu],
    ['dusk',/暮色|黄昏|夕阳|落日|日落|傍晚|晚霞|余晖/gu],
    ['night',/夜幕|入夜|午夜|夜空|夜色|雨夜|雪夜|深夜|月光|月色|夜晚|凌晨|半夜|夜里/gu]];
const moods=[['tender',/温柔|告白|心动|拥吻|相拥|亲吻|脸红|怦然|轻轻抱住/gu],
    ['sad',/离别|告别|泪水|低泣|悲伤|哭泣|落泪|哽咽/gu],
    ['tense',/紧张|危险|追杀|慌乱|屏住呼吸|惊慌|恐惧/gu],
    ['wonder',/惊叹|奇迹|不可思议|目瞪口呆|惊喜/gu]];
function latest(text,rules){
    let at=-1,found='';
    for(const [name,re] of rules){
        re.lastIndex=0;
        for(const match of text.matchAll(re)){
            if(match.index<at)continue;
            const before=text.slice(Math.max(0,match.index-8),match.index);
            if(/(?:没有|不像|仿佛|好像|不是|并非|明天|明日|如果|从前|记得|想起|要是|不再|未曾|似乎要).{0,3}$/u.test(before))continue;
            if(name!=='clear'&&/^(?:停了|已停|停歇|散去|熄灭)/u.test(text.slice(match.index+match[0].length)))continue;
            at=match.index;found=name;
        }
    }
    return found;
}
export function detectScene(text,cue={},fixed={}){
    const sample=text.slice(-720);
    const timeCue=cue.time&&cue.time!=='auto'?cue.time:'';
    const sceneCue=cue.scene&&cue.scene!=='auto'?cue.scene:'';
    const tone=cue.tone||latest(sample,moods)||'plain';
    const time=fixed.time&&fixed.time!=='auto'?fixed.time:timeCue||latest(sample,hours)||'auto';
    let scene=fixed.scene&&fixed.scene!=='auto'?fixed.scene:sceneCue||latest(sample,weather);
    if(!scene)scene=tone==='tender'?'bloom':tone==='sad'?'mist':tone==='wonder'?'firefly':'clear';
    if(scene==='rain'&&/雷鸣|闪电|雷声/u.test(sample.slice(-80)))scene='storm';
    return {scene,time,tone};
}
export function viewport(chat){
    const r=chat.getBoundingClientRect(),v=window.visualViewport;
    const top=Math.max(r.top,v?.offsetTop||0),left=Math.max(r.left,v?.offsetLeft||0);
    let bottom=Math.min(r.bottom,(v?.height||innerHeight)+(v?.offsetTop||0));
    const right=Math.min(r.right,(v?.width||innerWidth)+(v?.offsetLeft||0));
    for(const id of ['jt2-foot','send_form','jt2-composer']){
        const el=byId(id),b=el?.getBoundingClientRect();
        if(b?.height&&b.width&&b.top>top&&b.top<bottom&&b.left<right&&b.right>left&&getComputedStyle(el).visibility!=='hidden')bottom=b.top;
    }
    if(right-left<90||bottom-top<45)return;
    return {top,left,right,bottom,width:right-left,height:bottom-top};
}
function start(children,y){
    let lo=0,hi=children.length;
    while(lo<hi){
        const mid=(lo+hi)>>1,b=children[mid].getBoundingClientRect();
        if(b.height&&b.bottom<=y)lo=mid+1;
        else hi=mid;
    }
    return lo;
}
function paragraph(p,rect,top,bottom,dialogue,cache){
    if(!p.matches('p,blockquote,ul,ol')||!ordinary(p)||p.hasAttribute('data-jt35-source'))return;
    if(rect.bottom<=top||rect.top>=bottom)return;
    // Visibility and eligibility above remain live. Reuse the text-node map
    // only for dialogue, never for history, exports or on-screen interactions.
    let words=cache?.get(p);
    if(!words){words=wordsOf(p);cache?.set(p,words)}
    // A line crossing the screen edge must keep both its speaker and closing quote.
    if(dialogue){
        const text=words.text.trim();
        return text?{p,rect,words,a:0,b:words.text.length,text}:undefined;
    }
    let a=rect.top<top-1?words.line(top)?.at??0:0;
    let b=rect.bottom>bottom+1?words.line(bottom)?.at??0:words.text.length;
    if(a>=b||b<1)return;
    if(/[\uDC00-\uDFFF]/u.test(words.text[a]))a--;
    b=Math.min(b,a+3000);
    const text=words.text.slice(a,b).trim();
    if(text)return {p,rect,words,a,b,text};
}
function scanPages(chat,box,dialogue,cache){
    const aim=box.top+box.height*.42,all=[],rows=chat.children;
    const messages=ctx().chat;
    for(let i=start(rows,box.top);i<rows.length;i++){
        const el=rows[i],r=el.getBoundingClientRect();
        if(!r.height||r.bottom<=box.top)continue;
        if(r.top>=box.bottom)break;
        if(!el.matches('.mes[mesid][is_user=false][is_system=false]:not([hidden],[aria-hidden=true],.smallSysMes)'))continue;
        const id=Number(el.getAttribute('mesid')),msg=messages[id],root=el.querySelector(bodyText);
        if(!visibleReply(msg)||!root)continue;
        const parts=[],kids=root.children;
        for(let j=start(kids,box.top);j<kids.length&&parts.length<(dialogue?160:32);j++){
            const p=kids[j],bounds=p.getBoundingClientRect();
            if(bounds.height&&bounds.top>=box.bottom)break;
            if(bounds.bottom<=box.top)continue;
            const part=paragraph(p,bounds,box.top,box.bottom,dialogue,cache);
            if(part)parts.push(part);
        }
        if(!parts.length)continue;
        const mid=parts.reduce((a,b)=>distance(a,aim)<distance(b,aim)?a:b);
        all.push({box,id,el,msg,key:storyKey(msg),parts,mid,
            text:parts.map(p=>p.text).join('\n').slice(0,4400)});
    }
    return all;
}
// Only local typography can look ahead. Scene detection, recall, objects and
// requests still receive the literal on-screen slice from readingPage.
export function dialoguePages(chat,cache){
    const box=viewport(chat);
    if(!box)return [];
    return scanPages(chat,{...box,top:box.top-box.height,bottom:box.bottom+box.height},true,cache);
}
export function readingPage(chat){
    const box=viewport(chat);if(!box)return;
    const all=scanPages(chat,box,false),aim=box.top+box.height*.42;
    if(!all.length)return;
    const page=all.reduce((a,b)=>distance(a.mid,aim)<distance(b.mid,aim)?a:b);
    page.visible=all;
    return page;
}
function distance(part,y){
    return Math.max(0,part.rect.top-y,y-part.rect.bottom);
}
export function isLive(page){
    if(!page)return false;
    const m=ctx().chat?.[page.id];
    return visibleReply(m)&&storyKey(m)===page.key&&(!page.el||page.el.isConnected&&page.el.getAttribute('is_system')==='false'
        &&Number(page.el.getAttribute('mesid'))===page.id&&page.parts.every(item=>item.p.isConnected&&ordinary(item.p,false)&&
            wordsOf(item.p).text.slice(item.a,item.b).trim()===item.text));
}
// Keep a local setting across a paragraph boundary. The context may extend
// backwards from the reading line, never into the next page or the next reply.
export function sceneText(page){
    if(!page)return '';
    const {mid}=page;
    const edge=Math.min(mid.b,mid.a+Math.max(40,mid.text.length));
    const bits=[mid.words.text.slice(Math.max(0,edge-620),edge)];
    let left=720-bits[0].length,previous=mid.p.previousElementSibling;
    for(let i=0;previous&&left>0&&i<5;i++,previous=previous.previousElementSibling){
        if(!ordinary(previous)||previous.hasAttribute('data-jt35-source'))break;
        const s=previous.textContent.trim().slice(-left);bits.unshift(s);left-=s.length;
    }
    return bits.join(' ');
}
export function cueAt(page,items){
    const now=compactText(page.text);
    return items.find(v=>v.key===page.key&&compactText(v.anchor).length>=2&&now.includes(compactText(v.anchor)));
}
// Raw markup from a card is never used as an unpublished prop or memory. Only
// accept simple formatted narrative for off-screen recall and alternate swipes.
export function simpleText(m){
    if(!visibleReply(m))return '';
    if(/<(?:script|iframe|style|canvas|form|input|button|svg|table|select|textarea|video|audio|object|embed|template)\b|\b(?:onclick|aria-hidden|data-jt2-ignore)\s*=|\b(?:display|visibility)\s*:\s*(?:none|hidden)|\{\{[^}]*\}\}/iu.test(m.mes))return '';
    return sourceText(m).replace(/\n{3,}/g,'\n\n').trim();
}
export const propActions={letter:'拆开信封',phone:'点亮屏幕',news:'展开报纸',decree:'展开圣旨',identity:'翻看证件',diary:'翻开日记',tarot:'翻牌',photo:'翻到背面'};
const clues=[
    ['decree',/圣旨|诏书|诏令|奉天承运|敕令/u],
    ['tarot',/塔罗牌?|占卜牌|大阿尔卡那/u],
    ['identity',/身份证|证件|学生证|工作证|驾驶证|通行证|护照|名片/u],
    ['news',/报纸|早报|晚报|报刊|头版头条|新闻剪报/u],
    ['diary',/日记本?|手札|笔记本上|日志中|日誌/u],
    ['photo',/照片|相片|拍立得|合照|相纸/u],
    ['phone',/手机|短信|聊天记录|未读消息|屏幕亮起|来电显示|微信消息|消息提示/u],
    ['letter',/一封信|这封信|那封信|信封|信笺|信纸|书信|信件|信上|来信|情书|家书|火漆印|亲爱的.+[：:]/u]
];
export function propsOn(page,cue={}){
    const found=[];
    for(const [type,re] of clues){
        const i=page.parts.findIndex(v=>re.test(v.text));
        if(i<0&&cue.prop!==type)continue;
        const part=page.parts[i]||page.parts.find(v=>compactText(v.text).includes(compactText(cue.anchor)))||page.mid;
        const region=[part.text];
        // Continue only across adjacent visible quoted paragraphs. Never
        // conjure a letter from narration or include an unseen future reply.
        if(/[：:]\s*[“「『]?$/u.test(part.text)||/写着|如下|内容是|短信|日记|信纸上/u.test(part.text)){
            const index=page.parts.indexOf(part);
            for(let n=index+1;n<page.parts.length&&n<index+6;n++){
                const v=page.parts[n];
                if(v.p.previousElementSibling!==page.parts[n-1].p)break;
                if(!/^[“「『【]|^[^。\n：:]{1,14}[：:]/u.test(v.text)&&!v.p.matches('blockquote')&&!v.p.querySelector('q'))break;
                region.push(v.text);
            }
        }
        found.push({type,part,id:page.id,key:page.key,text:region.join('\n').slice(0,3600),page});
    }
    return found;
}
export function speakerName(part,page,cue,profiles){
    const quote=part.p.querySelector('q')?.textContent||part.text.match(/[“「『"](.+?)[”」』"]/u)?.[1];
    if(!quote)return '';
    if(cue?.speaker&&cue.quote&&compactText(quote).includes(compactText(cue.quote)))return cue.speaker;
    let lead=part.text.split(/[“「『"]/u,1)[0].slice(-48);
    if(!lead.trim()){
        const pos=page.parts.indexOf(part);
        if(pos>0&&/[：:]$/u.test(page.parts[pos-1].text))lead=page.parts[pos-1].text.slice(-48);
    }
    for(const profile of profiles){
        const names=[profile.name,...profile.aliases.split(/[,，、\s]+/)].filter(Boolean);
        if(names.some(name=>lead.includes(name)))return profile.name;
    }
    const name=lead.match(/(?:^|[。！？；，、\s])([\p{L}\p{N}·]{1,10}?)(?:轻声|低声|小声|冷冷地|缓缓|笑着)?(?:说(?:道)?|问(?:道)?|答(?:道)?|开口|喊(?:道)?|低语|道)?[：:，]\s*$/u)?.[1];
    return label(name&&!/^(?:他|她|我|你|它|对方|随后|忽然|于是|只听)$/u.test(name)?name:page.msg.name,32);
}
