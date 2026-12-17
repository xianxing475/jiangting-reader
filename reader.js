import {deferFrame,cancelWork} from './work.js';
/* 星邪书房 · SillyTavern / TauriTavern
 * No model calls, chat rewrites, telemetry, or remote assets. */
import {getCurrentUserHandle} from '/scripts/user.js';
import {rates} from './presets.js';
import {looks} from './palettes.js';
import {byId,bindHost,ctx,read,write,hash,keyRoot,look,fontStore,preferenceStore,generating} from './state.js';
import {createAppearance,isTheme,selectTheme} from './appearance.js';
import {createPanels} from './panels.js';
import {createSurface} from './surface.js';
import {journal} from './journal.js';
import {createShelf} from './shelf.js';
import {createDialog} from './dialogs.js';
import {createFlow} from './flow.js';
import {createComposer} from './compose.js';
import {createExcerpts} from './excerpts.js';
import {createPlatform} from './platform.js';

import {createProse} from './prose.js';
import {createFrames} from './frames.js';
import {createBridge} from './bridge.js';
import {createCompanion} from './companion.js';

let setup=null;
const saved=new WeakMap();
export function missingThemes(){
    const selector=byId('themes');
    if(!selector?.options.length)return;
    const names=new Set(Array.from(selector.options,o=>o.value));
    return looks.filter(p=>!names.has(p.name)&&!saved.get(selector)?.has(p.name)).length;
}
const stampKey=()=>keyRoot+'.'+hash(getCurrentUserHandle())+'.installed';
async function provision(){
    const selector=byId('themes');if(!selector?.options.length)return;
    if(!saved.has(selector))saved.set(selector,new Set());
    const pending=saved.get(selector);
    const has=name=>pending.has(name)||Array.from(selector.options).some(o=>o.value===name);
    let added=0;
    try{
        for(const p of looks){
            if(has(p.name))continue;
            const response=await fetch(new URL('themes/'+p.id+'.json',import.meta.url));
            if(!response.ok)throw Error('theme '+response.status);
            const theme=await response.json();
            if(theme.name!==p.name||!theme.custom_css||/@import/i.test(theme.custom_css))throw Error('invalid theme');
            if(has(p.name))continue;
            const save=await fetch('/api/themes/save',{method:'POST',headers:ctx().getRequestHeaders(),body:JSON.stringify(theme)});
            if(!save.ok)throw Error('save '+save.status);
            pending.add(p.name);added++;
        }
        write(stampKey(),true);
        if(added)globalThis.toastr?.success('刷新后到「用户设置 → UI 主题」选择一款江汀主题。','已补齐星邪书房主题',{timeOut:10000});
        return added;
    }catch(err){
        console.warn('[星邪书房] 主题安装未完成',err);
        globalThis.toastr?.warning('请刷新重试，也可从书房的 themes 文件夹手动导入缺少的主题。','星邪书房');
    }
}
export function install(){
    if(!setup)setup=provision().finally(()=>{setup=null});
    return setup;
}
export function ensureThemes(audit){
    if(!read(stampKey()))void install().then(n=>{
        if(n==null)audit?.log('未能补齐主题','warn');
        else if(n>0)audit?.log('已补齐 '+n+' 套主题');
    });
}
export function createReader(stateChanged,lookup,audit={log(){},probe(){},diagnose(){globalThis.toastr?.warning('请刷新页面，让书房各组件更新到同一版本。')}}){
    bindHost(lookup);
    const chat=byId('chat'),prose=createProse(chat,()=>byId('chat'));
    const body=document.body;
    const controller=new AbortController(),off=[];
    const listen=(el,name,fn,options={})=>el?.addEventListener(name,fn,{...options,signal:controller.signal});
    const frames=createFrames(chat,listen);
    function on(name,fn){
        const c=ctx(),event=c.eventTypes[name];if(!event)return;
        c.eventSource.on(event,fn);off.push(()=>c.eventSource.removeListener(event,fn));
    }
    let layoutFailed=false,starting=false;
    let active=false,disposed=false,switching=false,scheduled=0,resizeJob=0;
    let notebook,panels,surface,shelf,appearance,lastSlot,previousLayout;
    let pop,composer,excerpts,flow,autoFrame=0,autoOwned=false;
    let kind='off';
    const enabled=()=>active&&!disposed;
    const toolsOnly=()=>kind==='tools';
    const full=()=>enabled()&&!toolsOnly();
    function notify(message){
        if(!enabled())return;
        if(panels?.page())panels.flash(message);
        else if(toolsOnly())globalThis.toastr?.info(message,'星邪书房');
        else surface?.message(message);
    }
    const account=getCurrentUserHandle();
    const compact=createPlatform(keyRoot+'.'+hash(account),notify,()=>{if(active||isTheme())sync()},listen);
    const prefs=preferenceStore(account,compact,notify);
    const bridge=createBridge(prefs.scope,listen,sync,value=>{
        if(!Array.from(byId('themes')?.options||[]).some(o=>o.value===value&&!o.disabled))return false;
        if(full()){theme(value,true);return true}
        return selectTheme(value);
    });
    const companion=createCompanion(prefs.scope,listen,route);
    function imports(){
        if(enabled()&&notebook.state().auto)notebook.pause(true);
        bridge.open();
    }
    const render=open=>appearance.paint(open,bridge.sample(kind),kind==='blend',bridge.custom);
    const fonts=fontStore(prefs.scope,picked=>{
        if(picked)prefs.patch({font:'local'});
        if(!fonts.name&&prefs.get().font==='local')prefs.patch({font:'song'});
        if(enabled())update();
    },notify);
    function closeDrawers(){
        for(const el of document.querySelectorAll('#top-settings-holder > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)'))
            el.parentElement.querySelector(':scope > .drawer-toggle')?.click();
    }
    // Let the chosen card respond in the first frame. Font reflow in an
    // existing chat, especially with embedded cards, can occupy a whole frame.
    // All other updates consume the saved choice immediately. Never apply a
    // delayed patch to the next role, device or page.
    let planFrame=0,planJob=0,lastLook='';
    function inspect(){
        if(!enabled())return;
        const layout=appearance.get(),p=prefs.get();
        return {external:kind,custom:bridge.custom,
            paper:bridge.custom?'本机配色':kind!=='native'&&!bridge.builtIn?'外部主题':look(layout.paper)?.title||'自定',layout:layout.narrow?'手机':'电脑',
            mode:toolsOnly()?'仅阅读工具':({novel:'小说',talk:'对话',scene:'剧情'})[p.mode],
            frames:toolsOnly()?'保持原样':({auto:'智能适配',light:'兼容透明',off:'保持原样'})[compact.options.frames],
            lite:!!layout.lite,work:prose.metrics()};
    }
    function clearPlan(){
        if(!planFrame&&!planJob)return;
        cancelWork(planFrame);clearTimeout(planJob);
        planFrame=planJob=0;
        panels.panel.removeAttribute('aria-busy');
    }
    function update(preserve=true){
        clearPlan();
        if(!enabled())return;
        if(toolsOnly()){
            if(prefs.slot()!==lastSlot){lastSlot=prefs.slot();prefs.loadRole()}
            const sample=bridge.sample(kind);
            appearance.tools(sample);companion.tint(sample);
            panels.controls();companion.paint(notebook.state().auto);return;
        }
        if(preserve==='prose'){
            const at=!notebook.state().busy&&!generating()?notebook.anchor(true):null;
            const next=prefs.get().prose;
            body.dataset.jt2Prose=next;
            body.classList.toggle('jt2-safe',next==='card');
            prose.sync(next);panels.controls();
            if(at)notebook.settle(at);
            return;
        }
        if(preserve==='preset'){
            panels.panel.setAttribute('aria-busy','true');
            planFrame=deferFrame(()=>{
                planJob=setTimeout(()=>update(),0);
            });
            return;
        }
        const pin=preserve&&!notebook.state().busy&&!generating()?notebook.anchor(true):null;
        const previousHeight=pin&&!pin.end?chat.offsetHeight:0;
        if(prefs.slot()!==lastSlot){lastSlot=prefs.slot();prefs.loadRole();surface.nativeBar(prefs.get().dockNative)}
        const layout=render(Boolean(panels.page()));
        frames.sync(layout.night,compact.options.frames);
        const signature=[layout.paper,layout.narrow,layout.lite,prefs.get().mode,compact.options.frames].join('/');
        if(lastLook!==signature){
            lastLook=signature;
            const s=inspect();
            audit.log([s.layout,s.paper,s.mode,s.frames,s.lite?'轻量':'标准'].join(' · '));
            audit.probe();
        }
        prose.sync(prefs.get().prose);
        panels.controls();surface.sync(panels.page(),layout,notebook.state());
        composer.sync();excerpts.sync();flow.sync();
        if(pin){
            notebook.settle(pin);
            // A writing strip may resize the chat after an explicit recipe change.
            // Only neutralize the host's measured height delta, never a gesture.
            if(previousHeight&&Math.abs(previousHeight-chat.offsetHeight)>1)composer.pinWriting(previousHeight);
            notebook.progress(false);
        }
    }
    function theme(value,fromHost=false){
        const known=!fromHost&&look(value);
        if(known){
            bridge.reset(true);
            // Swatches change the local view, leaving the server's selected theme intact.
            const slot=known.dark?'dark':'light';
            prefs.patch({tint:known.id,paper:'match',art:'match',auto:'off',[slot]:known.id});
            update();
            return;
        }
        const choice=looks.find(v=>v.name===value);
        const before=notebook.anchor(true);
        if(choice){
            bridge.reset();
            prefs.patch({tint:'native',paper:'match',art:'match',auto:'off'});
            if(prefs.linked())prefs.switchScheme(choice.id);
        }
        switching=true;
        try{
            if(!selectTheme(value))notify('暂时无法切换，请检查酒馆主题。');
        }finally{switching=false}
        sync();
        if(enabled()&&before&&!generating())notebook.settle(before);
    }
    function route(id,arg={}){
        if(!enabled())return;
        switch(id){
            case 'bridge':imports();break;
            case 'original-ink':return bridge.reset(arg===true);
            case 'diagnose':
                if(notebook.state().auto)notebook.pause(true);
                void audit.diagnose();break;
            case 'companion':case 'plans':case 'reading':case 'toc':case 'marks':case 'art':case 'options':case 'tools':case 'profiles':
                if(id==='reading'&&!arg.fromPanel)id='plans';
                if(!arg.fromPanel&&(panels.page()===id||id==='plans'&&['reading','art','options','profiles','tools'].includes(panels.page()))){panels.close();return}
                if(generating()&&!appearance.get().side){notify('生成时保留停止按钮，完成后可打开面板。');return}
                if(notebook.state().auto)notebook.pause(true);
                closeDrawers();
                if(full()&&surface.desktop&&surface.native&&!prefs.get().dockNative)surface.nativeBar(false);
                panels.open(id);break;
            case 'close':panels.close();break;
            case 'custom-write':composer.configure();break;
            case 'clear-drafts':composer.clearDrafts();break;
            case 'note':excerpts.note(arg);break;
            case 'shelf':
                if(generating()){notify('回复完成后可打开书架。');return}
                closeDrawers();shelf.open();break;
            case 'bar':
                panels.close();surface.focus(false);
                if(surface.desktop)surface.nativeBar(true);else notify('酒馆工具位于顶部。');
                break;
            case 'return':
                closeDrawers();panels.close();surface.nativeBar(false);break;
            case 'native-default':surface.nativeBar(Boolean(arg));break;
            case 'focus':
                autoOwned=false;closeDrawers();panels.close();surface.focus(!surface.focused);break;
            case 'write':
                composer.pinWriting();
                surface.showForm(!surface.peek,!surface.peek);break;
            case 'fold':prefs.patch({toolFold:!prefs.get().toolFold});update();break;
            case 'night':{
                const p=prefs.get(),target=appearance.get().night?p.light:p.dark;
                theme(target);break;
            }
            case 'auto':
                if(full())composer.releasePin();
                if(notebook.state().auto)notebook.pause(true);
                else{panels.close();notebook.auto()}
                break;
            case 'rate':
                if(rates.some(r=>r[0]===arg)){prefs.patch({pace:arg});update(false)}
                break;
            case 'slower':case 'faster':
                prefs.patch({speed:appearance.get().speed+(id==='faster'?2:-2),pace:'manual'});
                update(false);break;
            case 'resume':{
                const saved=notebook.state().restore;
                if(saved)route('jump',{id:saved.id,opts:{...saved,resume:true}});
                break;
            }
            case 'jump':
                if(generating()){notify('回复生成完毕后即可跳转。');return}
                if(full())composer.releasePin();
                panels.close();
                void notebook.jump(arg.id,arg.opts);break;
            case 'generating':
                notebook.pause();shelf.close();pop.close();
                if(!appearance.get().side)panels.close();
                break;
        }
    }
    appearance=createAppearance({prefs,compact,listen,enabled:full,update,fonts});
    surface=createSurface({compact,prefs,listen,enabled:full,route,notify,update});
    function applyRole(){
        if(!enabled())return;
        pop.close();
        if(toolsOnly()){if(!starting){prefs.loadRole();update(false)}return}
        surface.wake();
        if(!starting){
            const previous=prefs.get();
            prefs.loadRole();
            if(previous!==prefs.get()||prefs.slot()!==lastSlot||planFrame||planJob)update(false);
            else{
                // Keep the reader layout when moving between chats with the
                // same preferences. Still swap drafts, pins and selections.
                composer.sync();excerpts.sync();flow.sync();
                if(panels.page())panels.controls();
            }
        }
        cancelWork(autoFrame);
        autoFrame=deferFrame(()=>{
            if(!enabled())return;
            if(autoOwned&&!prefs.get().autoFocus){autoOwned=false;surface.focus(false)}
            if(notebook.state().available&&prefs.get().autoFocus&&!surface.focused&&!generating()){
                surface.focus(true);autoOwned=surface.focused;
            }
        });
    }
    notebook=journal({
        prefs,listen,on,notify,enabled,device:compact,typing:()=>composer?.holding()&&body.classList.contains('jt3-typing'),refreshTime:state=>{
            if(panels?.page()==='toc'||panels?.page()==='marks')panels.paint(state());
        },speed:()=>appearance.get().speed,showPlayer:el=>{if(full())surface.reveal(el)},
        paint:s=>{
            if(enabled()){
                if(toolsOnly())companion.paint(s.auto);else surface.paint(s,appearance.get());
                panels?.paint(s);
            }
        },
        refresh:(reason,arg)=>{
            if(!enabled())return;
            if(reason==='change'){
                applyRole();
                if(full()&&!starting)surface.decorate();
                if(full()&&!notebook.state().available&&surface.focused)surface.focus(false);
            }
            panels.refresh(reason,arg);
            if(full()&&reason==='saved')surface.paint(notebook.state(),appearance.get());
        }
    });
    // Opening a bottom sheet or changing tabs must not remeasure the story.
    function panelChange(){
        const layout=appearance.get(),open=Boolean(panels.page());
        if(toolsOnly()){panels.controls();companion.page(open);return}
        if(planFrame||layout.narrow!==compact.matches){
            update();return;
        }
        if(layout.side&&open!==body.classList.contains('jt2-side')){
            // The desktop rail only moves the existing column horizontally.
            // It cannot change wrapping and needs no vertical anchor.
            if(layout.desktop){
                const next=render(open);
                panels.controls();surface.panelPage(panels.page(),next);
            }else update();
            return;
        }
        panels.controls();surface.panelPage(panels.page(),layout);
    }
    panels=createPanels({compact,panelChange,prefs,fonts,listen,enabled,journal:notebook,appearance,update,route,theme,notify});
    shelf=createShelf({scope:prefs.scope,listen,onOpen:()=>{notebook.pause();notebook.record();notebook.flush();panels.close()},
        afterClose:action=>{
            if(action!=='native'||!enabled())return;
            if(full())route('bar');
            const root=byId('rightNavHolder');
            if(!root?.querySelector('.openDrawer'))root?.querySelector('.drawer-toggle .drawer-icon')?.click();
        },notify});
    const shared={prefs,listen,on,enabled:full,notify,route,surface,journal:notebook,closePanel:()=>panels.close()};
    pop=createDialog(shared);
    flow=createFlow(shared);
    composer=createComposer({...shared,pop});
    excerpts=createExcerpts({...shared,pop,composer});
    function leave(){
        clearPlan();
        if(!active){compact.clear();return}
        if(chat.isConnected)notebook.record();
        active=false;lastLook='';notebook.leave();
        cancelWork(autoFrame);pop.close();panels.close();shelf.close();
        if(toolsOnly())companion.clear();
        else{
            frames.clear();prose.clear();composer.clear();flow.clear();excerpts.clear();
            surface.clear();appearance.clear();
            for(const cl of [...body.classList])if(cl.startsWith('jt2-'))body.classList.remove(cl);
        }
        compact.clear();
        for(const el of [panels.panel,panels.font,panels.file,shelf.dialog])el.remove();
        lastSlot='';autoOwned=false;stateChanged(false);
    }
    function layoutError(error){
        layoutFailed=true;
        audit.log('设备布局未能载入','error');
        console.warn('[星邪书房] 设备界面加载失败',error);
        if(!active)compact.clear();
        globalThis.toastr?.warning('书房界面载入失败，请在扩展设置中重新连接。');
        stateChanged(active);
    }
    function sync(){
        if(disposed)return;
        const nextKind=bridge.resolve(isTheme());
        if(kind!==nextKind&&(kind==='tools'||nextKind==='tools'||nextKind==='off'))leave();
        kind=nextKind;
        bridge.refresh();
        if(kind==='off'){layoutFailed=false;stateChanged(false);return}
        if(toolsOnly()){
            if(active){update(false);return}
            try{
                prefs.loadRole();companion.mount(panels.panel,shelf.dialog);
                active=true;starting=true;layoutFailed=false;
                update(false);notebook.start();stateChanged(true);
            }catch(error){leave();layoutError(error)}finally{starting=false}
            return;
        }
        compact.load(swapped=>{
            if(disposed||kind==='off'||toolsOnly())return;
            if(!active){
                if(body.classList.contains('jtr-open'))byId('jt-reader-panel')?.querySelector('[data-action=close]')?.click();
                body.classList.add('jt2-active');
                body.append(panels.panel,panels.file,panels.font,shelf.dialog);
                active=true;
                try{
                    prefs.loadRole();surface.mount();composer.mount();excerpts.mount();flow.mount();
                    surface.attach(panels.panel);update(false);
                    starting=true;
                    try{notebook.start()}finally{starting=false}
                }catch(err){leave();throw err}
            }else{
                if(swapped){
                    const open=panels.page();
                    notebook.pause();surface.attach(panels.panel);
                    prefs.loadRole();
                    if(open)panels.open(open==='tools'&&compact.matches?'options':open);
                    else update();
                }else update();
            }
            if(swapped||layoutFailed){layoutFailed=false;stateChanged(true)}
        },layoutError);
    }
    function schedule(){
        if(!scheduled)scheduled=deferFrame(()=>{scheduled=0;sync()});
    }
    // Host loaders may announce the same native theme again on startup.
    // Only an actual theme change can replace this device's reading recipe.
    let hostTheme=byId('themes')?.value;
    listen(byId('themes'),'change',()=>{
        const value=byId('themes')?.value;
        if(!switching&&value!==hostTheme){
            if(looks.some(t=>t.name===value)){
                bridge.reset();
                if(enabled())prefs.patch({tint:'native',paper:'match',art:'match',auto:'off'});
            }
        }
        hostTheme=value;
        schedule();
    });
    const observer=new MutationObserver(schedule);
    if(byId('custom-style'))observer.observe(byId('custom-style'),{childList:true,subtree:true,characterData:true});
    if(byId('themes'))observer.observe(byId('themes'),{childList:true,subtree:true});
    const layoutMode=()=>[body.classList.contains('movingUI'),body.classList.contains('waifuMode')].join('/');
    previousLayout=layoutMode();
    const bodyWatch=new MutationObserver(()=>{
        if(previousLayout!==layoutMode()){previousLayout=layoutMode();schedule()}
    });
    bodyWatch.observe(body,{attributes:true,attributeFilter:['class']});
    function resize(){
        if(!enabled())return;
        if(resizeJob)return;
        resizeJob=deferFrame(()=>{
            resizeJob=0;
            if(!enabled())return;
            // A soft keyboard resizes the visual viewport without changing the UI type.
            if(!toolsOnly()&&compact.current!==compact.wanted())sync();
            else update();
        });
    }
    listen(window,'resize',resize);
    listen(window.visualViewport,'resize',resize);
    // The host listens for library swipe events anywhere inside #sheld.
    // Keep horizontal tool scrolling and text selection from requesting a reply.
    function safeSwipe(e){
        if(!full()||!compact.matches||!compact.touch||!prefs.get().safeTouch||!e.target.closest?.('#sheld'))return;
        const target=e.target,inside=target.closest('#chat>.mes');
        if(target.closest('.jt2-ui,#form_sheld,.mes_edit_buttons,.mes_buttons,textarea,pre,code,table,details,[contenteditable]')||
            inside&&(!inside.classList.contains('last_mes')||!getSelection()?.isCollapsed))e.stopPropagation();
    }
    for(const type of ['swiped-left','swiped-right'])listen(window,type,safeSwipe,{capture:true});
    listen(window.visualViewport,'scroll',()=>{if(body.classList.contains('jt2-keyboard'))resize()});
    listen(document,'focusout',()=>{if(body.classList.contains('jt2-keyboard')||body.classList.contains('jt3-typing'))resize()});
    listen(document,'keydown',e=>{
        if(!enabled()||e.isComposing||e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]'))return;
        if(panels.page())panels.close();
        else if(surface.focused){
            if(surface.peek)surface.showForm(false);else surface.focus(false);
        }else if(notebook.state().auto)notebook.pause(true);
        else if(full()&&surface.desktop&&surface.native&&!document.querySelector('.drawer-content.openDrawer'))surface.nativeBar(false);
        else return;
        e.preventDefault();e.stopPropagation();
    });
    listen(document,'click',e=>{
        if(!enabled()||!panels.page()||e.target.closest('.jt2-ui,#jt32-bridge'))return;
        if(surface.desktop&&compact.options.pin&&appearance.get().side&&!e.target.closest('.drawer-toggle'))return;
        panels.close();
    },{capture:true});
    listen(document,'focusin',e=>{
        if(!enabled()||!panels.page()||e.target.closest('.jt2-ui,#jt32-bridge'))return;
        if(surface.desktop&&compact.options.pin&&appearance.get().side)return;
        if(e.target.closest('#send_form,.mes_edit_buttons,.drawer-content'))panels.close();
    });
    on('APP_READY',()=>{schedule();ensureThemes(audit)});
    on('GENERATION_STARTED',(type,options,dry)=>{if(enabled()&&!dry&&!['quiet','impersonate'].includes(type))route('generating')});
    on('GENERATION_ENDED',()=>{if(full())surface.gen()});
    function destroy(){
        if(disposed)return;
        try{leave()}finally{
            disposed=true;bridge.close();controller.abort();prose.clear();
            observer.disconnect();bodyWatch.disconnect();cancelWork(scheduled);cancelWork(resizeJob);
            for(const remove of off)remove();
            notebook.destroy();panels.destroy();appearance.destroy();fonts.dispose();compact.destroy();
        }
    }
    try{sync();void fonts.restore()}catch(e){destroy();throw e}
    return {destroy,sync,enabled,inspect,imports,checkFrames:frames.sample,layoutFailed:()=>layoutFailed,open(){
        if(!enabled())return;
        closeDrawers();
        if(panels.page())panels.close();
        route(toolsOnly()?'companion':'plans');
    }};
}
