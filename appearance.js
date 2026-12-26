import {playerMode} from './views.js';
import {printView} from './press.js';
import {texture} from './materials.js';
import {velocity} from './presets.js';
import {looks,originals} from './palettes.js';
import {family,fontRoles,illustration} from './collection.js';
import {namedLook} from './theme-names.js';
import {look,clamp,byId,activeLook} from './state.js';
import {node} from './ui.js';
import {createEngraving} from './editions.js';


export const isTheme=()=>{
    const root=getComputedStyle(document.documentElement);
    return !!(root.getPropertyValue('--jt-page').trim()&&root.getPropertyValue('--jt-serif').trim());
};
export function current(){
    const root=getComputedStyle(document.documentElement);
    const edition=originals.find(l=>l.id===root.getPropertyValue('--jt-edition').trim());
    const color=root.getPropertyValue('--jt-page').trim().toLowerCase();
    return edition||originals.find(p=>p.vars['--jt-page'].toLowerCase()===color)||
        namedLook(byId('themes')?.value)||looks[0];
}
export function selectTheme(name){
    const selector=byId('themes');
    if(!selector||selector.matches(':disabled')||![...selector.options].some(o=>o.value===name&&!o.matches(':disabled')))return false;
    if(selector.value!==name){
        selector.value=name;
        selector.dispatchEvent(new Event('change',{bubbles:true}));
    }
    return true;
}
export function createAppearance({prefs,compact,listen,enabled,update,fonts,downloads}){
    const body=document.body,root=document.documentElement;
    const engrave=createEngraving();
    // Outside #chat: a purely decorative margin device. The surrounding
    // application owns all messages, headings, drawers and input controls.
    const emblem=node('div');
    emblem.id='jt33-emblem';emblem.setAttribute('aria-hidden','true');
    const color=node('style'),probe=node('div'),wind=node('div');
    color.id='jt2-colors';wind.id='jt2-weather';wind.setAttribute('aria-hidden','true');
    probe.style.cssText='position:fixed!important;top:0;left:0;display:block!important;visibility:hidden!important;pointer-events:none;contain:strict;z-index:-100;box-sizing:content-box;border:0;min-width:0;max-width:none;';
    probe.setAttribute('aria-hidden','true');
    const dark=matchMedia('(prefers-color-scheme: dark)'),still=matchMedia('(prefers-reduced-motion: reduce)');
    let revision=-1,detail;
    let textureStyle,overrideStyle,displayed;
    let layout={},applied='',weather='',previous='',baseKey='',base;
    let restingWidth=0,restingHeight=0,restingHeader='';
    const css=new Set();
    function set(k,v){
        k='--jt2-'+k;
        // A PNG can be tens of kilobytes. Keep it off the host's inline
        // style attribute, which other extensions observe on every resize.
        if(k==='--jt2-paper'&&textureStyle){
            textureStyle.setProperty(k,v);return;
        }
        css.add(k);
        if(body.style.getPropertyValue(k)!==String(v))body.style.setProperty(k,String(v));
    }
    function paintTexture(p=prefs.get()){
        const lite=compact.options.lite;
        const token=[p.texture,p.grain,layout.paper,layout.night,lite].join('-');
        if(applied!==token){
            applied=token;
            set('paper',lite?'none':texture(p.texture,layout.paper,p.grain,layout.night));
        }
        if(layout.type)layout.type={...layout.type,texture:p.texture,grain:p.grain};
    }
    function measure(){
        // Measure the native custom properties at the root, before the 1.x browser overrides.
        const native=getComputedStyle(root);
        const get=k=>native.getPropertyValue('--jt-'+k).trim();
        const key=[innerWidth,innerHeight,...['size','leading','gap','margin','indent','sheet-width'].map(get),
            native.getPropertyValue('--fontScale'),native.getPropertyValue('--sheldWidth')].join(';');
        if(baseKey===key&&base)return base;
        baseKey=key;
        probe.style.width='var(--jt-sheet-width, 860px)';
        probe.style.height='var(--jt-margin, 20px)';
        probe.style.fontSize='calc(var(--jt-size, 18px) * var(--fontScale, 1))';
        // Outside body so the measurement is independent from the last 1.x/2.x width.
        root.append(probe);
        const metrics=getComputedStyle(probe);
        base={size:Math.round((parseFloat(metrics.fontSize)||18)*2)/2,line:parseFloat(get('leading'))||1.94,
            gap:parseFloat(get('gap'))||.86,indent:parseFloat(get('indent'))!==0,
            margin:Math.round(parseFloat(metrics.height)||20),width:Math.round((parseFloat(metrics.width)||860)/10)*10};
        probe.remove();return base;
    }
    function landscape(motion){
        if(weather===motion)return;
        weather=motion;wind.replaceChildren();wind.remove();
        if(!motion)return;
        wind.dataset.effect=motion;
        for(const side of ['west','east']){
            const layer=node('div','jt2-'+side);
            for(let i=0;i<(motion==='mist'?3:motion==='snow'?24:12);i++){
                const item=node('i');
                const speed=motion==='snow'?11:motion==='mist'?26:motion==='ripples'?7:14;
                item.style.cssText='left:'+(4+Math.random()*89)+'%;top:'+(motion==='snow'||motion==='leaves'||motion==='maple'?-3:motion==='ripples'?70+Math.random()*26:10+Math.random()*76)+'%;animation-delay:-'+(Math.random()*24)+'s;animation-duration:'+(speed*(.8+Math.random()*.7))+'s;--jt2-drift:'+(Math.random()*88-48)+'px;--jt2-scale:'+(.55+Math.random()*.7);
                layer.append(item);
            }
            wind.append(layer);
        }
        byId('bg1')?.after(wind);
    }
    function scoped(sample){
        if(detail===sample)return;
        detail=sample;
        // Only the reader's own colour namespace. Never replace SmartTheme
        // properties on the host or change UI theme CSS in adaptive mode.
        for(const [k,v] of Object.entries(sample.vars))if(k.startsWith('--jt-')){
            css.add(k);body.style.setProperty(k,v);
        }
        set('dialogue',sample.vars['--SmartThemeQuoteColor']||'var(--jt-accent)');
    }
    function tools(sample){
        scoped(sample);
        const narrow=compact.matches,base={size:18,line:1.9},p=prefs.get();
        layout={base,narrow,desktop:!narrow,side:false,foreign:true,speed:velocity(p,base),
            night:sample.dark,lite:true,screenWidth:innerWidth,screenHeight:innerHeight};
        return layout;
    }
    function viewport(view,screenHeight,screenWidth,narrow){
        const keyboard=Boolean(view&&document.activeElement?.matches('input,textarea,[contenteditable=true]')&&
            view.scale<=1.02&&screenHeight-view.height>80);
        // TT gives the WebView the space *above* its IME. visualViewport and
        // innerHeight then shrink together. Keep the native insets untouched.
        const typing=narrow&&document.activeElement===byId('send_textarea');
        if(restingWidth!==screenWidth||!typing){
            restingWidth=screenWidth;restingHeight=screenHeight;
            restingHeader=narrow?getComputedStyle(root).getPropertyValue('--jt-height').trim():'';
        }
        const nativeTyping=typing&&!keyboard&&restingHeight-screenHeight>96&&
            Boolean(globalThis.__TAURITAVERN__||globalThis.__TAURITAVERN_MAIN_READY__);
        const visualHeight=Math.floor(keyboard?view.height:screenHeight);
        const visualTop=Math.floor(keyboard?view.offsetTop:0);
        return {keyboard,nativeTyping,visualHeight,visualTop};
    }
    function applyKeyboard({keyboard,nativeTyping,visualHeight,visualTop}){
        body.classList.toggle('jt2-keyboard',keyboard);
        // A small WebView during IME animation is not a landscape phone.
        // Use the real toolbar height measured before typing.
        if(nativeTyping&&restingHeader)set('resting-header',restingHeader);
        body.classList.toggle('jt3-typing',nativeTyping);
        set('visual-height',visualHeight+'px');set('visual-top',visualTop+'px');
    }
    function resizeKeyboard(){
        // During Android IME animations only the visual viewport moves.
        // Do not remount panels or measure the library on each resize event.
        if(!layout.narrow||layout.fit||layout.screenWidth!==innerWidth||layout.screenHeight!==innerHeight)return false;
        if(!body.classList.contains('jt2-keyboard')&&!document.activeElement?.matches('input,textarea,[contenteditable=true]'))return false;
        applyKeyboard(viewport(window.visualViewport,innerHeight,innerWidth,true));
        return true;
    }
    function paint(open=false,extra=null,foreign=false,custom=false,fit=false,raw=prefs.get()){
        const native=current(),b=measure();
        let p=raw;
        const wanted=activeLook(p,new Date(),dark.matches)||look(p.tint)?.id||prefs.scheme()||native.id;
        const scheme=downloads.available(wanted)?wanted:native.id;
        const paperId=p.paper==='match'||!downloads.available(p.paper)?scheme:p.paper;
        const art=p.art==='match'||!downloads.available(p.art)?scheme:p.art;
        const palette=extra||look(paperId),scene=look(art);
        const press=!fit&&palette.extra&&p.prose!=='card'?palette.id:'';
        const print=press&&p.printLayouts?.[press]?.mode||'mine';
        if(press&&p.prose!=='card')p=printView(raw,press,compact.matches,print);
        const hostWidth=fit?(byId('chat')?.clientWidth||innerWidth):0;
        const {desktop,narrow,standard,side,panelWidth,dock,air,width,left,gutter,icons}=fit?
            {desktop:!compact.matches,narrow:compact.matches,standard:false,side:false,panelWidth:388,dock:0,air:0,
                width:Math.min(hostWidth,p.width??hostWidth),left:0,gutter:Math.min(p.margin??0,hostWidth*.1),icons:false}:
            compact.geometry(p,b,open);
        const {lite,pin}=compact.options;
        // Snapshot visualViewport before writing any CSS variables. On Android
        // even a single scale/offset read can flush a full style recalculation.
        const view=window.visualViewport,screenHeight=innerHeight,screenWidth=innerWidth;
        const keyboardState=viewport(view,screenHeight,screenWidth,narrow);
        const ratio=left/screenHeight;
        layout={scheme,art,paper:paperId,foreign,fit,palette,press,print,type:p,
            borrowed:!!extra,pigment:custom?'正在使用导入的配色，选择内置纸色可恢复。':foreign?(extra?(fit?'正在适应当前美化。选择纸色可单独更换正文配色。':'正在使用外部主题配色。选择纸色可单独更换书页。'):'正在使用内置纸色。点击「恢复主题外观」可跟随外部主题。'):'',speed:velocity(p,b),base:b,narrow,visibleWidth:width,font:fonts.name,
            desktop,standard,side,icons,lite,performance:compact.options.performance,screenWidth,screenHeight,night:palette.dark};
        // Prepare the bundled palettes once. Changing a preset then only selects
        // tokens already present, without replacing a stylesheet mid-interaction.
        if(fit)scoped(palette);
        if(!fit&&(!color.isConnected||revision!==downloads.revision)){
            revision=downloads.revision;
            color.textContent='body.jt2-active{}\nbody.jt2-active[data-jt32-palette][data-jt2-paper]{}\n'+looks.filter(t=>downloads.available(t.id)).map(theme=>{
                const vars=Object.entries(theme.vars).map(([k,v])=>k+':'+v).join(';');
                const paper='body.jt2-active[data-jt2-paper="'+theme.id+'"]{'+vars+';--jt-paper:var(--jt2-paper);--jt2-light:'+(theme.dark?'#f1d8ad':'#fffcf1')+';color-scheme:'+(theme.dark?'dark':'light')+';}';
                const sides='body.jt2-active[data-jt2-art="'+theme.id+'"],body.jt2-active[data-jt2-paper="'+theme.id+'"]:is([data-jt2-art="plain"],[data-jt2-art="original"]){--jt-west:url("'+illustration(theme,'L',downloads)+'");--jt-east:url("'+illustration(theme,'R',downloads)+'");--jt2-desk:'+theme.desk+';}';
                return paper+sides;
            }).join('\n');
            document.head.append(color);
            textureStyle=color.sheet?.cssRules[0]?.style;
            overrideStyle=color.sheet?.cssRules[1]?.style;displayed=null;
            if(textureStyle&&css.delete('--jt2-paper'))body.style.removeProperty('--jt2-paper');
            applied='';
        }
        body.toggleAttribute('data-jt32-palette',!fit&&!!extra);
        if(!fit&&displayed!==extra&&overrideStyle){
            if(extra){
                for(const [k,v] of Object.entries(extra.vars))overrideStyle.setProperty(k,v);
                overrideStyle.colorScheme=extra.dark?'dark':'light';
            }else overrideStyle.cssText='';
            displayed=extra;
        }
        body.classList.toggle('jt32-blend',foreign&&!fit);
        body.toggleAttribute('data-jt33-paper',fit&&(!extra||custom));
        const style=palette.extra?palette.id:'',artwork=scene?.extra&&(!fit||!extra||p.art!=='match')?scene.id:'';
        engrave(style);
        const inlay=style&&downloads.inlay(style);
        if(inlay&&!lite&&!fit&&standard&&desktop&&left>=154&&artwork===style){
            if(emblem.textContent!==palette.title)emblem.textContent=palette.title;
            if(!emblem.isConnected)body.append(emblem);
        }else if(emblem.isConnected)emblem.remove();
        if(inlay||body.hasAttribute('data-jt33-inlay'))set('inlay',inlay?'url("'+inlay+'")':'none');
        for(const [name,value] of Object.entries({jt33Style:style,jt33Scene:artwork,jt33Inlay:inlay?style:'',jtPress:press,jtPrint:press&&print!=='mine'&&p.prose!=='card'?press:'',jtPressMotion:press&&p.motion&&!lite&&!still.matches?'on':''})){
            if(value){if(body.dataset[name]!==value)body.dataset[name]=value}
            else if(name in body.dataset)delete body.dataset[name];
        }
        set('illustration',artwork?'url("'+downloads.url(artwork)+'")':'none');
        set('cover',artwork?'url("'+illustration(scene)+'")':'none');
        paintTexture(p);
        fonts.activate(p);
        const font=family(p.font,!!fonts.name);
        for(const [key] of fontRoles)set(key,p[key]&&p[key]!=='inherit'?family(p[key],!!fonts.name):'var(--jt2-family)');
        const setpx=(k,v)=>set(k,v+'px');
        setpx('width',width);setpx('left',left);setpx('panel',panelWidth);setpx('margin',gutter);
        applyKeyboard(keyboardState);
        set('west-pos',(art==='day'||art==='night')&&ratio<.16?clamp(27+ratio*75,28,39)+'%':'39%');
        setpx('air',air);setpx('dock',dock);setpx('size',p.size??b.size);
        set('letter',p.letter+'em');set('line',p.line??b.line);set('gap',(p.gap??b.gap)+'em');
        set('indent',(p.indent??b.indent)?'2em':'0');set('weight',p.weight);set('align',p.align);
        set('song','var(--jt-serif)');set('family',font);
        const hostLayout=fit?compact.wanted():compact.current;
        if(body.dataset.jt3Layout!==hostLayout)body.dataset.jt3Layout=hostLayout;
        body.classList.toggle('jt3-icons',icons);
        body.classList.toggle('jt3-pin',desktop&&pin);
        body.classList.toggle('jt3-lite',lite);
        body.classList.toggle('jt3-sheet',!side);
        const attrs={paper:paperId,art,prose:p.prose,title:p.title,hand:p.hand,player:playerMode(p),mode:p.mode,shortcuts:p.shortcuts};
        for(const [k,v] of Object.entries(attrs))if(body.getAttribute('data-jt2-'+k)!==v)body.setAttribute('data-jt2-'+k,v);
        for(const [k,v] of Object.entries({desk:desktop,standard,side:side&&open,dark:palette.dark,
            actors:p.actors,quote:p.quote,aside:p.aside,fold:p.toolFold,open:desktop&&open,
            safe:p.prose==='card','noavatar':!p.avatar,quiet:p.quietMeta}))
            body.classList.toggle('jt2-'+k,v);
        landscape(!fit&&!lite&&p.motion&&desktop&&!still.matches&&scene?scene.motion:'');
        previous=wanted;
        if(p.auto==='clock'&&!tick)tick=setInterval(resync,30000);
        if(p.auto!=='clock'&&tick){clearInterval(tick);tick=0}
        return layout;
    }
    const resync=()=>{
        if(!enabled())return;
        const change=activeLook(prefs.get(),new Date(),dark.matches);
        if(change&&change!==previous)update();
    };
    let tick=0;
    listen(dark,'change',resync);listen(still,'change',()=>{if(enabled())update()});
    listen(document,'visibilitychange',()=>{if(!document.hidden)resync()});
    function clear(){

        clearInterval(tick);tick=0;
        restingWidth=restingHeight=0;
        for(const cl of ['jt3-icons','jt3-pin','jt3-lite','jt3-sheet','jt3-tools-away','jt3-typing'])body.classList.remove(cl);
        delete body.dataset.jt3Layout;
        delete body.dataset.jtPress;delete body.dataset.jtPrint;delete body.dataset.jtPressMotion;
        layout={};
        emblem.remove();engrave('');delete body.dataset.jt33Scene;delete body.dataset.jt33Style;delete body.dataset.jt33Inlay;delete body.dataset.jt33Paper;detail=null;
        body.classList.remove('jt32-blend');body.removeAttribute('data-jt32-palette');
        landscape('');color.remove();textureStyle=overrideStyle=displayed=null;applied=previous=baseKey='';
        for(const k of css)body.style.removeProperty(k);
        css.clear();
        for(const a of ['art','paper','prose','title','player','hand','mode','shortcuts'])body.removeAttribute('data-jt2-'+a);
    }
    return {paint,tools,resizeKeyboard,get:()=>layout,clear,texture:paintTexture,
        destroy(){clearInterval(tick);clear()}
    };
}
