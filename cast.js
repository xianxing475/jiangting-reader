import {inkColor,replaces,voiceSources} from './ink.js';
import {hash} from './host.js';
import {family} from './collection.js';
import {voiceProfile,inks,voices,quotes,effects,label} from './stage-data.js';
import {node} from './ui.js';
import {action,field} from './dialogs.js';
import {speakerName} from './scene-reading.js';
import {message,select} from './stage-dialog.js';

// Only approved palette names can enter these scoped rules. No HTML is
// injected into messages. Keep the original text nodes and native selection.
const colors={rose:['#923249','#ffadc3'],blue:['#19549d','#9dccff'],jade:['#096050','#81e2c1'],gold:['#815322','#f6ce81'],plum:['#70459c','#e6b8ff']};
const swatches=Object.keys(colors);
const marks={corner:'"「" "」" "『" "』"',double:'"『" "』" "「" "」"'};
const animation={glow:'jt38-glow',ink:'jt38-ink',signal:'jt38-signal',soft:'jt38-soft'};
function autoProfile(name,text,tone){
    const color=swatches[parseInt(hash(name).split('.')[0],36)%swatches.length];
    const v=voiceProfile({name,color});
    if(/系统提示|电子音|机械音|机械声|机器人|仿生人|终端播报/u.test(text+name))Object.assign(v,{font:'mono',effect:'signal',color:'blue'});
    else if(/神谕|神明|圣女|神祇|天神|圣音/u.test(text+name))Object.assign(v,{effect:'glow',color:'gold'});
    else if(/耳语|低语|神秘人|暗影/u.test(text+name))Object.assign(v,{effect:'ink',color:'plum'});
    else if(tone==='tender'||/柔声|轻声|呢喃/u.test(text))Object.assign(v,{effect:'soft',color:'rose'});
    else if(/冷声|冷淡|冰冷/u.test(text))v.color='blue';
    return v;
}
const colorsOf=(p,dark)=>colors[p.color]?.[dark?1:0]||'var(--jt2-dialogue,var(--SmartThemeQuoteColor,currentColor))';
function fontOf(p){return p.font==='inherit'?'var(--jt2-quoteFont,var(--jt2-family))':family(p.font,true)}
function attribution(part,page,cue,cast,quote,lead){
    const pos=page.parts.indexOf(part);
    if(!lead.trim()&&pos>0&&/[：:]$/u.test(page.parts[pos-1].text))lead=page.parts[pos-1].text.slice(-48);
    const local={...part,p:{querySelector:()=>({textContent:quote})},text:lead+'“'+quote+'”'};
    const name=speakerName(local,page,cue,cast)||label(page.msg.name,32);
    if(!name)return;
    return cast.find(item=>item.name===name||item.aliases.split(/[,，、\s]+/).includes(name))||
        autoProfile(name,lead,cue?.tone);
}
export function pageNames(page,cast,cue){
    if(!page)return [];
    return [...new Set([...page.parts.map(v=>speakerName(v,page,cue,cast)),label(page.msg.name,32)].filter(Boolean))];
}
export function castPaint(){
    const style=node('style');style.id='jt38-voices';
    let painted=new Map(),ranges=new Set(),cssText='',segments=new WeakMap();
    function removeHighlights(){
        for(const key of ranges)globalThis.CSS?.highlights?.delete(key);
        ranges.clear();
    }
    function clear(){
        removeHighlights();
        for(const [el,key] of painted)if(el.dataset.jt38Voice===key)delete el.dataset.jt38Voice;
        painted.clear();style.remove();cssText='';segments=new WeakMap();
    }
    function parse(part,page,cue,cast,key){
        const seen=segments.get(part.words);
        if(seen?.key===key)return seen;
        const tags=[],spans=[];
        const {p,words,a,b,text}=part;
        const quoted=[];
        for(const q of p.querySelectorAll('q')){
            if(q.parentElement.closest('q')||q.matches('[class],[style],[hidden]'))continue;
            const start=words.offset(q,0),end=words.offset(q,q.childNodes.length);
            if(start<0||start>=b||end<=a||!q.textContent.trim())continue;
            quoted.push([start,end]);
            const next=attribution(part,page,cue,cast,q.textContent,words.text.slice(Math.max(0,start-42),start));
            if(next)tags.push([q,next]);
        }
        const first=words.text.indexOf(text,a);
        for(const match of text.matchAll(/[“「『"]([^”」』"\n]{1,650})[”」』"]/gu)){
            const loc=first+match.index;
            if(first<0||quoted.some(([start,end])=>start<loc+match[0].length&&end>loc))continue;
            const pre=text.slice(Math.max(0,match.index-42),match.index);
            const next=attribution(part,page,cue,cast,match[1],pre);
            if(!next)continue;
            if(match[0]===words.text.trim()){
                tags.push([p,next]);continue;
            }
            if(!globalThis.Highlight||!globalThis.CSS?.highlights||loc<0)continue;
            const region=words.range(loc,loc+match[0].length);
            if(!region)continue;
            spans.push([region,next]);
        }
        const item={key,tags,spans};
        segments.set(words,item);
        return item;
    }
    function paint(views,cast,hint,night,quiet,readingInk,quoteColor){
        const applied=new Map(),definitions=new Map(),highlights=new Map(),ids=new Map();
        // In original-colour mode leave the cascade to ST and the card.
        // Keep the actor's font, quotation marks, ornament and motion.
        const original=readingInk?.mode==='off';
        const profiles=JSON.stringify(cast);
        const add=p=>{
            if(ids.has(p))return ids.get(p);
            const id=(night?'vn':'v')+hash(JSON.stringify(p)).replace('.','-');
            definitions.set(id,p);ids.set(p,id);return id;
        };
        for(const page of views){
            const cue=hint(page);
            const context=JSON.stringify([page.key,page.msg.name,cue?.speaker,cue?.quote,cue?.tone])+profiles;
            let previous='';
            for(const part of page.parts){
                const key=JSON.stringify([previous,part.a,part.b])+context;
                const {tags,spans}=parse(part,page,cue,cast,key);
                previous=part.text.slice(-48);
                for(const [el,profile] of tags)applied.set(el,add(profile));
                if(original)continue;
                for(const [range,profile] of spans){
                    const name='jt38-'+add(profile);
                    if(!highlights.has(name))highlights.set(name,[]);
                    highlights.get(name).push(range);
                }
            }
        }
        for(const [el,id] of painted)if(!applied.has(el)&&el.dataset.jt38Voice===id)delete el.dataset.jt38Voice;
        painted=applied;
        for(const [el,id] of painted)if(el.dataset.jt38Voice!==id)el.dataset.jt38Voice=id;
        const lines=[],sources=new Map();
        for(const [id,p] of definitions){
            const sel='body #sheld #chat>.mes[is_user=false][is_system=false] .mes_text [data-jt38-voice="'+id+'"]';
            const ink=colorsOf(p,night);
            const decoration=p.quote==='bar'?'border-inline-start:2px solid currentColor;padding-inline-start:.28em;':
                p.quote==='dot'?'text-decoration:underline dotted;text-underline-offset:.32em;':'';
            const quote=marks[p.quote]?'quotes:'+marks[p.quote]+';':'';
            const motion=!quiet&&animation[p.effect]?'animation:'+animation[p.effect]+' 4.6s ease-in-out infinite;':'';
            const color=original?'':'color:'+ink+'!important;';
            lines.push(sel+'{'+color+'font-family:'+fontOf(p)+'!important;'+quote+decoration+motion+'}');
            if(quote)lines.push(sel+':is(q)::before{content:open-quote}'+sel+':is(q)::after{content:close-quote}');
            if(original)continue;
            const source=ink.startsWith('var(')?quoteColor:ink;
            sources.set('jt38-'+id,source);
            const textInk=replaces(readingInk,source)?inkColor(readingInk,night,'quote'):ink;
            lines.push('::highlight(jt38-'+id+'){color:'+textInk+'}');
        }
        const css=lines.join('\n');
        if(cssText!==css){
            style.textContent=css;cssText=css;
            if(css&&!style.isConnected)document.head.append(style);
            else if(!css)style.remove();
        }
        // HighlightRegistry changes invalidate paint. Keep a matching set
        // (including the exact DOM Range identities) registered across frames.
        for(const name of ranges)if(!highlights.has(name)){
            globalThis.CSS?.highlights?.delete(name);ranges.delete(name);
        }
        for(const [name,spans] of highlights){
            let current=CSS.highlights.get(name);
            if(current?.size!==spans.length||!spans.every(r=>current.has(r))){
                current=new Highlight(...spans);
                CSS.highlights.set(name,current);ranges.add(name);
            }
            voiceSources.set(current,sources.get(name));
        }
    }
    return {paint,clear};
}
export function openCast(env,page,back,first=''){
    const {pop,store,appearance}=env;
    const cast=env.data().cast;
    const options=[...new Set([...pageNames(page,cast,env.cueFor(page)),...cast.map(i=>i.name)])];
    const selected=first||options[0]||'';
    const prior=cast.find(v=>v.name===selected);
    const draft={...(prior||autoProfile(selected,page?.mid.text||'','plain'))};
    pop.open('stage-cast','角色对白',(main,end)=>{
        const info=message();
        if(options.length){
            const bar=node('div','jt38-buttons');
            for(const name of options){
                const b=action(name,()=>openCast(env,page,back,name),'jt2-chipbtn');
                b.setAttribute('aria-pressed',String(selected===name));bar.append(b);
            }
            main.append(bar);
        }
        const name=field('角色名',draft.name,32),aliases=field('别名',draft.aliases,100);
        name.placeholder='填写名字，也可以添加新人物';aliases.placeholder='别名，用顿号分隔';
        const sample=node('div','jt38-speech');
        const speaker=node('small','jt2-muted'),quote=node('q','','我会记得你说过的话。');
        sample.append(speaker,quote);
        function paint(){
            speaker.textContent=label(name.value,32)||'对白试读';
            quote.style.color=colorsOf(draft,appearance.get().night);
            quote.style.fontFamily=fontOf(draft);
            quote.style.quotes=marks[draft.quote]||'auto';
            quote.dataset.mark=draft.quote;
            quote.style.animation=!env.quiet()&&animation[draft.effect]?animation[draft.effect]+' 4.6s ease-in-out infinite':'none';
        }
        name.addEventListener('input',paint);
        main.append(sample,name,aliases);
        for(const [k,t,items] of [['color','对白颜色',inks],['font','字体',voices],['quote','标记',quotes],['effect','文字动效',effects]])
            main.append(select(t,draft[k],items,v=>{draft[k]=v;paint()}));
        if(env.prefs?.get()?.readerInk?.mode==='off')
            main.append(node('small','jt2-muted','当前跟随原色。保存的角色字色可在「阅读 → 字体颜色 → 角色配色」重新显示。'));
        main.append(node('small','jt2-muted','本篇单独记住。原文中已有明确署名时优先使用。段落内的普通引号可按浏览器能力着色，独立对白支持字体和动效。'),info);
        const exit=action('返回',back);
        end.append(exit);
        if(prior)end.append(action('恢复自动',()=>{if(store({cast:cast.filter(p=>p.name!==selected)}))back()}));
        end.append(action('保存',()=>{
            const item=voiceProfile({...draft,name:name.value,aliases:aliases.value});
            if(!item.name){info.textContent='请填写角色名。';return}
            const list=cast.filter(r=>r.name!==item.name);
            if(list.length>=60){info.textContent='本篇最多 60 人，请先恢复一位角色的自动设置。';return}
            if(store({cast:[item,...list]}))back();
        },'jt2-filled'));
        paint();return exit;
    });
}
