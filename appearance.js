import {velocity} from './presets.js';
import {looks} from './palettes.js';
import {look,clamp,byId,activeLook} from './state.js';
import {node} from './ui.js';

const url=file=>new URL('art/'+file,import.meta.url).href;
export const isTheme=()=>{
    const root=getComputedStyle(document.documentElement);
    return !!(root.getPropertyValue('--jt-page').trim()&&root.getPropertyValue('--jt-serif').trim());
};
export function current(){
    const root=getComputedStyle(document.documentElement);
    const edition=look(root.getPropertyValue('--jt-edition').trim());
    const color=root.getPropertyValue('--jt-page').trim().toLowerCase();
    return edition||looks.find(p=>p.vars['--jt-page'].toLowerCase()===color)||
        looks.find(p=>p.name===byId('themes')?.value)||looks[0];
}
export function selectTheme(name){
    const selector=byId('themes');
    if(!selector||![...selector.options].some(o=>o.value===name&&!o.disabled))return false;
    if(selector.value!==name){
        selector.value=name;
        selector.dispatchEvent(new Event('change',{bubbles:true}));
    }
    return true;
}
export function createAppearance({prefs,compact,listen,enabled,update,fonts}){
    const body=document.body,root=document.documentElement;
    const color=node('style'),probe=node('div'),wind=node('div');
    color.id='jt2-colors';wind.id='jt2-weather';wind.setAttribute('aria-hidden','true');
    probe.style.cssText='position:fixed!important;top:0;left:0;display:block!important;visibility:hidden!important;pointer-events:none;contain:strict;z-index:-100;box-sizing:content-box;border:0;min-width:0;max-width:none;';
    probe.setAttribute('aria-hidden','true');
    const dark=matchMedia('(prefers-color-scheme: dark)'),still=matchMedia('(prefers-reduced-motion: reduce)');
    const silk=new Image(),canvas=node('canvas'),cache=new Map();
    let layout={},applied='',override='',weather='',previous='',baseKey='',base;
    const css=new Set();
    function set(k,v){
        k='--jt2-'+k;
        css.add(k);
        if(body.style.getPropertyValue(k)!==String(v))body.style.setProperty(k,String(v));
    }
    function paper(grain){
        if(grain===100||!silk.naturalWidth)return 'url("'+url('silk.png')+'")';
        if(!grain)return 'none';
        if(!cache.has(grain)){
            canvas.width=silk.naturalWidth;canvas.height=silk.naturalHeight;
            const gc=canvas.getContext('2d');gc.globalAlpha=grain/100;
            gc.drawImage(silk,0,0);
            cache.set(grain,'url("'+canvas.toDataURL('image/png')+'")');
            if(cache.size>5)cache.delete(cache.keys().next().value);
        }
        return cache.get(grain);
    }
    listen(silk,'load',()=>{if(enabled())set('paper',paper(prefs.get().grain))});
    silk.src=url('silk.png');
    function measure(){
        // Measure the native custom properties at the root, before the 1.x browser overrides.
        const native=getComputedStyle(root);
        const get=k=>native.getPropertyValue('--jt-'+k).trim();
        const key=[innerWidth,innerHeight,...['size','leading','gap','margin','indent','sheet-width'].map(get),
            native.getPropertyValue('--fontScale'),native.getPropertyValue('--sheldWidth')].join(';');
        if(baseKey===key&&base)return base;
        baseKey=key;
        probe.style.width='var(--jt-sheet-width)';
        probe.style.height='var(--jt-margin)';
        probe.style.fontSize='calc(var(--jt-size) * var(--fontScale, 1))';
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
    function paint(open=false){
        const p=prefs.get(),native=current(),b=measure();
        const scheme=activeLook(p,new Date(),dark.matches)||look(p.tint)?.id||prefs.scheme()||override||native.id;
        const paperId=p.paper==='match'?scheme:p.paper,art=p.art==='match'?scheme:p.art;
        const palette=look(paperId),scene=look(art),narrow=compact.matches;
        const standard=!body.classList.contains('movingUI')&&!body.classList.contains('waifuMode');
        const desktop=standard&&!narrow&&innerHeight>=600;
        const side=standard&&innerWidth>=790;
        const panelWidth=clamp(Math.round(innerWidth*.246),332,382);
        const dock=desktop?clamp(Math.round(innerWidth*.041),56,66):0;
        const air=desktop?clamp(Math.round(innerWidth*.0115),10,22):0;
        const right=desktop?dock+air+12:0;
        const panel=side&&open?panelWidth+(desktop?20:12):0;
        const space=innerWidth-panel;
        const desired=narrow?innerWidth:clamp(p.width??b.width,560,innerWidth-216);
        // Keep the sun and boat together on normal laptop screens. Give a narrow desktop
        // the full remaining width first, without reducing the readable column further.
        const reserve=open&&desktop?Math.max(0,Math.min(innerHeight*.18,innerWidth*.14,space-right-Math.max(636,innerWidth*.47))):0;
        const width=Math.round(Math.min(desired,space-right-reserve));
        const left=Math.max(0,Math.round(Math.min((innerWidth-width)/2,space-right-width)));
        const gutter=narrow?Math.min(p.margin??b.margin,innerWidth<420?36:56):Math.min(b.margin,Math.round(width*.093));
        layout={scheme,art,paper:paperId,speed:velocity(p,b),base:b,narrow,visibleWidth:width,font:fonts.name,
            desktop,standard,side,night:palette.dark};
        const token=[paperId,art,scheme,native.id,p.grain].join('-');
        if(token!==applied){
            applied=token;
            const vars=Object.entries(palette.vars).map(([k,v])=>k+':'+v).join(';');
            const sideArt=scene||palette;
            // Only bundled palette values and trusted local asset paths enter CSS.
            color.textContent='body.jt2-active{'+vars+';--jt-paper:var(--jt2-paper);--jt-west:url("'+url(sideArt.id+'L.webp')+'");--jt-east:url("'+url(sideArt.id+'R.webp')+'");--jt2-desk:'+sideArt.desk+';--jt2-light:'+(palette.dark?'#f1d8ad':'#fffcf1')+';color-scheme:'+(palette.dark?'dark':'light')+';}';
            if(!color.isConnected)document.head.append(color);
            set('paper',paper(p.grain));
        }
        const font=p.font==='local'&&fonts.name?'"JiangtingStudyLocal", var(--jt2-song)':p.font==='kai'?'"STKaiti","KaiTi","Kaiti SC","BiauKai",var(--jt2-song)':p.font==='sans'?'var(--jt-sans)':'var(--jt2-song)';
        const setpx=(k,v)=>set(k,v+'px');
        setpx('width',width);setpx('left',left);setpx('panel',panelWidth);setpx('margin',gutter);
        const view=window.visualViewport;
        const keyboard=Boolean(view&&view.scale<=1.02&&innerHeight-view.height>80&&
            document.activeElement?.matches('input,textarea,[contenteditable=true]'));
        body.classList.toggle('jt2-keyboard',keyboard);
        setpx('visual-height',Math.floor(keyboard?view.height:innerHeight));
        setpx('visual-top',Math.floor(keyboard?view.offsetTop:0));
        const ratio=left/innerHeight;
        set('west-pos',(art==='day'||art==='night')&&ratio<.16?clamp(27+ratio*75,28,39)+'%':'39%');
        setpx('air',air);setpx('dock',dock);setpx('size',p.size??b.size);
        set('letter',p.letter+'em');set('line',p.line??b.line);set('gap',(p.gap??b.gap)+'em');
        set('indent',(p.indent??b.indent)?'2em':'0');set('weight',p.weight);set('align',p.align);
        set('song','var(--jt-serif)');set('family',font);
        const attrs={paper:paperId,art,title:p.title,hand:p.hand,player:p.player,mode:p.mode,shortcuts:p.shortcuts};
        for(const [k,v] of Object.entries(attrs))if(body.getAttribute('data-jt2-'+k)!==v)body.setAttribute('data-jt2-'+k,v);
        for(const [k,v] of Object.entries({desk:desktop,standard,side:side&&open,dark:palette.dark,
            actors:p.actors,quote:p.quote,aside:p.aside,fold:p.toolFold,open,
            safe:p.cardSafe,'noavatar':!p.avatar,quiet:p.quietMeta}))
            body.classList.toggle('jt2-'+k,v);
        landscape(p.motion&&desktop&&!still.matches&&scene?scene.motion:'');
        previous=scheme;
        return layout;
    }
    const resync=()=>{
        if(!enabled())return;
        const change=activeLook(prefs.get(),new Date(),dark.matches);
        if(change&&change!==previous)update();
    };
    const tick=setInterval(resync,15000);
    listen(dark,'change',resync);listen(still,'change',()=>{if(enabled())update()});
    listen(document,'visibilitychange',()=>{if(!document.hidden)resync()});
    function clear(){
        landscape('');color.remove();applied=override=previous=baseKey='';
        for(const k of css)body.style.removeProperty(k);
        for(const a of ['art','paper','title','player','hand','mode','shortcuts'])body.removeAttribute('data-jt2-'+a);
    }
    return {paint,get:()=>layout,fallback:id=>{override=look(id)?.id||''},clear,
        destroy(){clearInterval(tick);clear();cache.clear()}
    };
}
