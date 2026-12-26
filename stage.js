import {read,write,ctx,bookKey,generating} from './state.js';
import {stageSettings,cleanStage,changeStage,props} from './stage-data.js';
import {readingPage,dialoguePages,isLive,cueAt,propsOn,detectScene,sceneText} from './scene-reading.js';
import {createAtmosphere} from './atmosphere.js';
import {castPaint} from './cast.js';
import {echoIndex} from './echoes.js';
import {node} from './ui.js';

export function createStage(deps){
    const {enabled,listen,on,chat,appearance,journal,studio,toolsOnly,prefs,notify,pop,panels,audit}=deps;
    const key=prefs.scope+'.scene38';
    let options=stageSettings(read(key)),running=false,timer=0,animation=0,menuId=0,session=null;
    let markerAction=null,autoUntil=0,failed=false,scrolling=false,settle=0;
    let voiceFrame=0,voiceRetry=0,voiceTop=NaN,words=new WeakMap();
    const suppressed=key=>document.body.getAttribute('data-jt-hide')?.split(' ').includes(key);
    const balance=()=>{const l=appearance.get();return l?.lite||l?.narrow&&l.performance!=='full'};
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const ambient=createAtmosphere(),cast=castPaint(),finder=echoIndex(()=>queue(32));
    const data=()=>journal.state().book.stage||cleanStage();
    const quiet=()=>media.matches||!options.motion||options.light||prefs.get().motionUI==='off'||
        !!appearance.get()?.lite||(navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=4;
    const available=()=>{
        const s=journal.state();
        return enabled()&&s.available&&s.key===bookKey(prefs.scope,ctx())&&s.book===session;
    };
    const smart=()=>available()&&journal.state().book.intelligence?.enabled===true;
    const chip=node('button','jt2-ui');chip.id='jt38-marker';chip.type='button';chip.hidden=true;
    function cueFor(page){
        if(!page||!smart())return;
        return cueAt(page,data().cues)||cueAt(page,studio.hints());
    }
    function store(patch){
        if(!available()||generating()||journal.state().busy){notify('请等待聊天加载完成。');return false}
        if(!changeStage(journal,patch)){notify('本机保存失败，已保留原设置。');return false}
        refresh(0);return true;
    }
    function saveOptions(draft){
        const next=stageSettings(draft);
        if(!write(key,next))return false;
        options=next;
        if(!options.echoes||!options.enabled)finder.reset();
        sync();
        return true;
    }
    function hide(){
        if(!chip.hidden)chip.hidden=true;
        markerAction=null;
    }
    function clearScene(){
        hide();ambient.clear();chip.remove();
    }
    function release(){
        clearScene();cast.clear();
        cancelAnimationFrame(voiceFrame);clearTimeout(voiceRetry);
        voiceFrame=voiceRetry=0;voiceTop=NaN;words=new WeakMap();
    }
    const readable=()=>running&&available()&&options.enabled&&!document.hidden&&!toolsOnly()&&prefs.get().prose!=='card';
    // Dialogue must not wait for the scene debounce, the echo index, a closed
    // keyboard or a scroll stop. Keep settled lines intact while streaming.
    function voices(){
        if(!running||voiceFrame)return;
        if(!options.dialogue&&!Number.isFinite(voiceTop)&&!voiceRetry)return;
        voiceFrame=requestAnimationFrame(()=>{
            voiceFrame=0;clearTimeout(voiceRetry);voiceRetry=0;
            try{
                if(!readable()||!options.dialogue){cast.clear();voiceTop=NaN;return}
                if(journal.state().busy||generating()){
                    voiceRetry=setTimeout(voices,250);return;
                }
                const pages=dialoguePages(chat,words);
                // Retain only the current prefetch window, even for 10k loaded turns.
                words=new WeakMap();
                for(const page of pages)for(const item of page.parts)words.set(item.p,item.words);
                const layout=appearance.get();
                cast.paint(pages,data().cast,cueFor,layout.night,quiet(),prefs.get().readerInk,layout.palette?.vars?.['--SmartThemeQuoteColor']);
                voiceTop=chat.scrollTop;
            }catch{
                cast.clear();voiceTop=NaN;
                if(!failed){audit.log('角色对白暂时无法着色，已保留原文','warn');failed=true}
            }
        });
    }
    function refresh(ms){
        voices();queue(ms);
    }
    function objects(page){
        if(!options.enabled||!options.objects||!page)return [];
        return (page.visible||[page]).flatMap(p=>propsOn(p,cueFor(p)));
    }
    function showMarker(page,part,caption,fn){
        if(!part||scrolling||!options.markers||panels.page()||pop.active()||
            document.querySelector('dialog[open],#jt2-excerpt:not([hidden])')||getSelection()?.isCollapsed===false)return;
        const {box}=page;
        const r=part.words.range(part.a,part.b);
        const last=r&&Array.from(r.getClientRects()).filter(rect=>rect.height&&rect.bottom<=box.bottom+1).at(-1);
        if(!last||last.top<box.top)return;
        const tab=appearance.get().narrow;
        const edge=Math.floor(Math.min(box.right,chat.getBoundingClientRect().left+chat.clientLeft+chat.clientWidth));
        const limit=Math.ceil(Math.max(last.right,part.rect.right))+(tab?3:8);
        const width=tab?Math.min(21,edge-limit):30,height=tab?36:30;
        const top=Math.round(last.top+(last.height-height)/2);
        if(width<16||top<box.top+2||top+height>box.bottom-2)return;
        // Stay wholly in the outer gutter. If the host menu or a floating
        // control occupies it, try one slot inward, never the printed column.
        const blank=x=>[x+1,x+width/2,x+width-1].every(px=>
            [top+1,top+height/2,top+height-1].every(py=>{
                const el=document.elementFromPoint(px,py);
                return el===chat||el===page.el||el===part.p.parentElement||el===part.p.parentElement.parentElement;
            }));
        const outer=edge-width-(tab?0:8);
        const left=(tab?[outer]:[outer,outer-width-8]).find(x=>x>=limit&&blank(x));
        if(left===undefined)return;
        chip.toggleAttribute('data-tab',tab);
        chip.textContent=caption==='忆'?'忆':({信件:'信',手机:'讯',圣旨:'旨',证件:'证',塔罗牌:'牌',日记:'记',照片:'照',报纸:'报'})[caption]||'阅';
        chip.setAttribute('aria-label',caption==='忆'?'打开前文呼应':'打开'+caption);
        chip.style.cssText='top:'+top+'px;left:'+left+'px;width:'+width+'px;height:'+height+'px';
        if(!chip.isConnected)document.body.append(chip);
        chip.hidden=false;markerAction=fn;
    }
    listen(chip,'click',event=>{
        event.preventDefault();event.stopPropagation();const run=markerAction;hide();run?.();
    });
    function renderPage(){
        animation=0;hide();
        if(!readable()){
            release();return;
        }
        if(generating()||journal.state().busy){clearScene();queue(240);return}
        if(pop.active()||document.querySelector('dialog[open]')){ambient.clear();return}
        if(document.activeElement?.closest('#send_textarea,#chat .edit_textarea')&&appearance.get().narrow){
            ambient.clear();return;
        }
        if(scrolling&&balance()){ambient.pause();return}
        const markers=options.markers&&!suppressed('markers');
        const weather=options.weather&&!suppressed('weather');
        if(!weather&&(!markers||scrolling||panels.page())){ambient.clear();return}
        const page=readingPage(chat);
        if(!page){clearScene();return}
        const selection=data(),cue=cueFor(page);
        if(weather){
            const context=sceneText(page);
            const setting=detectScene(context,cue&&cueAt({text:context,key:page.key},[cue]),selection);
            ambient.paint(page.box,setting,appearance.get(),options,quiet());
        }else ambient.clear();
        if(!markers||scrolling||panels.page())return;
        if(options.echoes)finder.ensure(page.id);
        const first=objects(page).sort((a,b)=>Number(b.page===page)-Number(a.page===page))[0];
        if(first)showMarker(first.page,first.part,props[first.type],()=>{
            if(isLive(first.page))deps.route('object38',{item:first});
        });
        if(!markerAction&&options.echoes){
            const ref=finder.lookup(page,selection,cue,false).matches[0];
            if(ref)showMarker(page,page.mid,'忆',()=>{if(isLive(page))deps.route('echo38',{page})});
        }
    }
    function run(){
        timer=0;cancelAnimationFrame(animation);
        animation=requestAnimationFrame(()=>{
            try{renderPage()}catch{
                release();
                if(!failed){audit.log('当前页面无法使用入戏效果，已保留原文','warn');failed=true}
            }
        });
    }
    function queue(ms=80){
        if(!running||!enabled())return;
        clearTimeout(timer);timer=setTimeout(run,ms);
    }
    function invalidate(id){
        words=new WeakMap();studio.invalidate();
        // A swipe of the last turn does not invalidate the thousands of
        // earlier turns already indexed. Positions at or after an edit do.
        if(!Number.isSafeInteger(id)||id<0||id<finder.length())finder.reset();
        hide();
    }
    const observer=new MutationObserver(records=>{
        if(!running||!enabled())return;
        let privacy=false,dirty=false;
        for(const r of records){
            const el=r.target.nodeType===Node.TEXT_NODE?r.target.parentElement:r.target;
            if(!el)continue;
            if(r.type==='attributes'){
                if(r.oldValue===el.getAttribute(r.attributeName))continue;
                if(el.parentElement===chat&&el.matches('.mes[mesid]')&&!['class','style'].includes(r.attributeName)){
                    privacy=true;break;
                }
                // Ignore animations on the surrounding card or host wrapper.
                if(['class','style'].includes(r.attributeName)&&!el.matches('.mes_text > :is(p,blockquote,ul,ol),.mes_text :is(q,em,strong,span,b,i,li)')){
                    if(el.parentElement===chat&&el.matches('.mes')){
                        if(r.attributeName==='class'&&(r.oldValue||'').split(/\s+/).includes('smallSysMes')!==el.classList.contains('smallSysMes')){
                            privacy=true;break;
                        }
                        if(r.attributeName==='style'&&/(display|visibility|opacity)\s*:/i.test((r.oldValue||'')+';'+el.style.cssText))dirty=true;
                    }
                    continue;
                }
            }
            const item=el.closest('.mes_text > :is(p,blockquote,ul,ol)');
            if(item)words.delete(item);
            if(item||el===chat||el.matches('.mes,.mes_block,.mes_text'))dirty=true;
        }
        if(privacy){
            invalidate();
            if(pop.active()?.startsWith('stage-'))pop.close();
            release();
        }
        if(privacy||dirty&&!generating())refresh(110);
    });
    const modal=new MutationObserver(()=>queue(35));
    const reflow=()=>{if(running){hide();refresh(70)}};
    const resize=new ResizeObserver(reflow);
    function clear(){
        menuId++;session=null;suspend();
    }
    // Preserve the open settings dialog and chat identity when disabling effects.
    function suspend(){
        running=false;
        observer.disconnect();modal.disconnect();resize.disconnect();
        clearTimeout(timer);clearTimeout(settle);cancelAnimationFrame(animation);animation=timer=settle=0;
        scrolling=false;invalidate();release();
    }
    function sync(){
        if(!enabled())return;
        if(session!==journal.state().book){
            clear();session=journal.state().book;
        }
        if(panels.page()&&panels.panel){
            const button=panels.panel.querySelector('[data-jt=parallel]');
            if(button)button.hidden=!options.enabled||!options.compare;
        }
        if(!options.enabled){if(running)suspend();return}
        if(!running){
            running=true;
            resize.observe(chat);
            observer.observe(chat,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,
                attributeFilter:['is_system','is_user','mesid','aria-hidden','hidden','inert','data-jt2-ignore','class','style','contenteditable','role','data-action','onclick']});
            modal.observe(pop.box,{attributes:true,attributeFilter:['open']});
        }
        refresh(55);
    }
    const env={...deps,quiet,smart,options:()=>options,saveOptions,store,data,objects,cueFor,finder,available};
    async function open(id='stage',arg={}){
        sync();hide();
        const mark=++menuId,book=session,valid=()=>enabled()&&mark===menuId&&book===journal.state().book&&!generating();
        const page=arg?.page||readingPage(chat);
        if(page&&options.echoes&&options.enabled)finder.ensure(page.id);
        const menu=await import('./stage-menu.js');
        if(!valid())return;
        await menu.stageMenu(env,id,arg,page,valid);
    }
    listen(chat,'scroll',()=>{
        if(!running||!enabled()||!options.enabled||toolsOnly()||prefs.get().prose==='card')return;
        const skip=balance();
        if(!scrolling){hide();if(skip)ambient.pause()}
        scrolling=true;clearTimeout(settle);
        if(options.dialogue&&(!Number.isFinite(voiceTop)||Math.abs(chat.scrollTop-voiceTop)>=chat.clientHeight*.4))voices();
        if(!skip&&performance.now()>autoUntil){autoUntil=performance.now()+360;queue(8)}
        settle=setTimeout(()=>{scrolling=false;refresh(32)},155);
    },{passive:true});
    for(const target of [window,window.visualViewport])listen(target,'resize',reflow,{passive:true});
    listen(document.fonts,'loadingdone',reflow);
    listen(chat,'load',reflow,{capture:true});
    listen(chat,'contentvisibilityautostatechange',e=>{
        if(!e.skipped&&e.target.parentElement===chat)reflow();
    },{capture:true});
    listen(document,'close',()=>queue(50),{capture:true});
    listen(document,'toggle',e=>{if(e.target?.matches?.('dialog'))queue(40)},{capture:true});
    listen(document,'visibilitychange',()=>{if(document.hidden)release();else refresh(0)});
    listen(document,'selectionchange',()=>{if(getSelection()?.isCollapsed===false)hide();else queue(190)});
    listen(document,'focusin',e=>{
        if(balance()&&e.target.matches?.('#send_textarea,#chat .edit_textarea'))ambient.pause();
        queue(130);
    });listen(document,'focusout',()=>queue(130));
    listen(media,'change',()=>refresh(15));
    listen(window,'storage',e=>{
        if(e.key===key){options=stageSettings(read(key));if(!options.echoes)finder.reset();sync()}
    });
    for(const name of ['MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_SWIPE_DELETED']){
        on(name,id=>{
            if(!running)return;
            invalidate(name==='MESSAGE_DELETED'?undefined:id);menuId++;
            if(pop.active()?.startsWith('stage-'))pop.close();
            clearScene();refresh(135);
        });
    }
    for(const name of ['MORE_MESSAGES_LOADED','MESSAGE_RECEIVED','CHARACTER_MESSAGE_RENDERED','GENERATION_ENDED','GENERATION_STOPPED'])
        on(name,()=>refresh(120));
    on('GENERATION_STARTED',(type,opts,dry)=>{
        if(running&&!dry&&!['quiet','impersonate'].includes(type)){menuId++;clearScene()}
    });
    return {sync,open,clear,cancel(){menuId++},destroy:clear};
}
