import {stageLoader} from './stage-loader.js';
import {deferredSheets} from './sheets.js';
import {chapterSettings} from './chapter-settings.js';
import {immersiveDisplay} from './immersive-display.js';
import {createMega} from './mega.js';
import {createStudio} from './studio.js';
import {createStory} from './story.js';
import {createComfort} from './comfort.js';
import {createRecall} from './recall.js';
import {selectPrint} from './press.js';
import {deferFrame,cancelWork} from './work.js';
/* 星邪书房 · SillyTavern / TauriTavern
 * Optional per-chat smart summaries use the host API. No chat rewrites or telemetry. */
import {getCurrentUserHandle} from '/scripts/user.js';
import {rates} from './presets.js';
import {fontRoles} from './collection.js';
import {watchThemes,markActive,namedLook,fillThemes} from './theme-names.js';
export {missingThemes,reviewNames} from './theme-names.js';
import {byId,bindHost,ctx,read,write,hash,keyRoot,look,fontStore,preferenceStore,generating} from './state.js';
import {createAppearance,isTheme,selectTheme} from './appearance.js';
import {createPanels} from './panels.js';
import {createSurface} from './surface.js';
import {journal} from './journal.js';
import {createShelf} from './shelf.js';
import {createDialog} from './dialogs.js';
import {createGuide} from './guide.js';
import {createFlow} from './flow.js';
import {createComposer} from './compose.js';
import {createExcerpts} from './excerpts.js';
import {createPlatform} from './platform.js';

import {createProse} from './prose.js';
import {createFrames} from './frames.js';
import {createBridge} from './bridge.js';
import {createDownloads} from './downloads.js';
import {createCompanion} from './companion.js';

let setup=null;
const stampKey=()=>keyRoot+'.'+hash(getCurrentUserHandle())+'.installed';
async function provision(){
    try{
        const added=await fillThemes();
        if(added==null)return;
        write(stampKey(),true);
        if(added)globalThis.toastr?.success('刷新后到「用户设置 → UI 主题」选择一款书房内置主题。','已补齐星邪书房主题',{timeOut:10000});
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
        audit?.report?.();
    });
}
export function createReader(stateChanged,lookup,audit={log(){},probe(){},diagnose(){globalThis.toastr?.warning('请刷新页面，让书房各组件更新到同一版本。')}}){
    bindHost(lookup);
    const chat=byId('chat'),prose=createProse(chat,()=>byId('chat'),row=>notebook?.streamChapter(row));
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
    let stage,pop,guide,composer,excerpts,flow,autoFrame=0,autoOwned=false;
    let kind='off',pendingView=null;
    const enabled=()=>active&&!disposed;
    const toolsOnly=()=>kind==='tools';
    const island=()=>toolsOnly()||kind==='fit';
    const full=()=>enabled()&&!island();
    function notify(message){
        if(!enabled())return;
        if(panels?.page())panels.flash(message);
        else if(island())globalThis.toastr?.info(message,'星邪书房');
        else surface?.message(message);
    }
    const account=getCurrentUserHandle();
    const compact=createPlatform(keyRoot+'.'+hash(account),notify,()=>{if(active||isTheme())sync()},listen);
    const prefs=preferenceStore(account,compact,notify);
    const downloads=createDownloads(prefs.scope,()=>{if(enabled()&&!toolsOnly())update()},()=>{
        const p=prefs.get();
        return [p.paper,p.art,p.tint,prefs.scheme(),p.light,p.dark];
    });
    const bridge=createBridge(prefs.scope,listen,open=>{
        sync();
        if(open===true){
            closeDrawers();
            if(island()&&enabled())route('companion',{fromPanel:true});
        }
    },value=>full()||island()?theme(value,true):selectTheme(value));
    const display=immersiveDisplay({prefs,compact,enabled,listen,notify,toolsOnly});
    const companion=createCompanion(prefs.scope,listen,route,notify,prefs,()=>surface?.adapt(),display.focus);
    const activeUI=()=>island()?companion:surface;
    function imports(){
        if(enabled()&&notebook.state().auto)notebook.pause(true);
        bridge.open();
    }
    const render=open=>appearance.paint(open,bridge.sample(kind),kind==='blend'||kind==='fit',bridge.custom,kind==='fit',comfort.value());
    const fonts=fontStore(prefs.scope,picked=>{
        if(picked==='font'||fontRoles.some(([key])=>key===picked))prefs.adjust(appearance?.get().press,{[picked]:'file.'+fonts.current});
        if(!fonts.name){
            const current=prefs.get(),fallback={};
            if(current.font==='local')fallback.font='song';
            for(const [key] of fontRoles)if(current[key]==='local')fallback[key]='inherit';
            if(Object.keys(fallback).length)prefs.patch(fallback);
        }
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
        display.sync();mega.settings(compact.options.lite);
        stage?.sync();
        if(preserve==='paper'&&!toolsOnly()){
            appearance.texture();panels.paperControls();return;
        }
        if(toolsOnly()){
            if(prefs.slot()!==lastSlot){lastSlot=prefs.slot();prefs.loadRole()}
            const sample=bridge.sample(kind);
            appearance.tools(sample);display.color(appearance.get());companion.tint(sample);companion.sync();
            panels.controls();companion.paint(notebook.state().auto);
            composer.sync();excerpts.sync();flow.sync();return;
        }
        if(preserve==='prose'&&!appearance.get().palette?.extra){
            const at=!notebook.state().busy&&!generating()?notebook.anchor(true):null;
            const next=prefs.get().prose;
            body.dataset.jt2Prose=next;
            body.classList.toggle('jt2-safe',next==='card');
            prose.sync(next,{...appearance.get(),type:prefs.get()});notebook.syncChapters();panels.controls();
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
        if(prefs.slot()!==lastSlot){lastSlot=prefs.slot();prefs.loadRole();if(full())surface.nativeBar(prefs.get().dockNative)}
        const layout=render(Boolean(panels.page()));
        display.color(layout);
        frames.sync(layout.night,compact.options.frames);
        const signature=[layout.paper,layout.narrow,layout.lite,prefs.get().mode,compact.options.frames].join('/');
        if(lastLook!==signature){
            lastLook=signature;
            const s=inspect();
            audit.log([s.layout,s.paper,s.mode,s.frames,({smooth:'流畅优先',balanced:'智能平衡',full:'完整效果'})[compact.options.performance]].join(' · '));
            audit.probe();
        }
        prose.sync(prefs.get().prose,layout);
        notebook.syncChapters();
        panels.controls();
        if(island()){
            companion.tint(layout.palette);companion.sync();surface.adapt();companion.paint(notebook.state().auto);
        }else surface.sync(panels.page(),layout,notebook.state());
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
            if(!downloads.available(known.id)){route('styles',{fromPanel:true});notify('下载后即可使用「'+known.title+'」。');return}
            bridge.reset(true);
            // Swatches change the local view, leaving the server's selected theme intact.
            const slot=known.dark?'dark':'light';
            const previous=prefs.get();
            const choice=known.extra&&!previous.printLayouts?.[known.id]&&kind!=='fit'?selectPrint(previous,known.id,'house'):{};
            prefs.patch({...choice,tint:known.id,paper:'match',art:'match',auto:'off',[slot]:known.id});
            update();
            return;
        }
        switching=true;
        try{
            if(!selectTheme(value)){notify('暂时无法切换，请检查酒馆主题。');return false}
            const choice=namedLook(value);
            if(choice&&isTheme()){
                bridge.reset();
                prefs.patch({tint:'native',paper:'match',art:'match',auto:'off'});
                if(prefs.linked())prefs.switchScheme(choice.id);
            }
        }finally{switching=false}
        sync();
        return true;
    }
    function route(id,arg={}){
        if(!enabled())return;
        sheets.cancel();stage?.cancel();
        switch(id){
            case 'stage':case 'stage-settings':case 'parallel':case 'object38':case 'echo38':case 'tailor':
                void stage.open(id,arg);break;
            case 'standard':case 'smart':case 'smart-settings':studio.choose(id);break;
            case 'exceptions':mega.exceptions();break;
            case 'guide':guide.manual();break;
            case 'bridge':imports();break;
            case 'original-ink':return bridge.reset(arg===true);
            case 'diagnose':
                if(notebook.state().auto)notebook.pause(true);
                void audit.diagnose();break;
            case 'reset-launch':companion.reset();break;
            case 'styles':case 'fonts':case 'preferences':case 'companion':case 'plans':case 'reading':case 'story':case 'toc':case 'marks':case 'art':case 'options':case 'tools':case 'profiles':
                if(!arg.fromPanel&&(panels.page()===id||id==='reading'&&['plans','story','art','options','profiles','tools','styles','fonts'].includes(panels.page()))){panels.close();return}
                if(generating()&&!appearance.get().side){notify('生成时保留停止按钮，完成后可打开面板。');return}
                if(notebook.state().auto)notebook.pause(true);
                closeDrawers();
                if(full()&&surface.desktop&&surface.native&&!prefs.get().dockNative)surface.nativeBar(false);
                panels.open(id);break;
            case 'close':panels.close();break;
            case 'custom-write':composer.configure();break;
            case 'clear-drafts':composer.clearDrafts();break;
            case 'note':excerpts.note(arg);break;
            case 'recall':recall.open(arg);break;
            case 'comfort':comfort.open();break;
            case 'recap':if(!studio.recap())story.recap();break;
            case 'chapter-settings':chapterSettings({pop,journal:notebook,route,toolsOnly});break;
            case 'archive':story.archive(arg);break;
            case 'metrics':case 'postcard':case 'backup':case 'storage':case 'proof':case 'ink':
                void sheets.open(id,arg);break;
            case 'new-file':story.edit(arg);break;
            case 'shelf':
                if(generating()){notify('回复完成后可打开书架。');return}
                closeDrawers();shelf.open();break;
            case 'bar':
                mega.exit();panels.close();surface.focus(false);
                if(full()&&surface.desktop)surface.nativeBar(true);else notify('酒馆工具位于顶部。');
                break;
            case 'return':
                closeDrawers();panels.close();surface.nativeBar(false);break;
            case 'native-default':if(full())surface.nativeBar(Boolean(arg));break;
            case 'try-view':case 'mega':case 'focus':
                flow.cancel();
                notebook.holdViewport();
                if(island())composer.pinWriting();
                autoOwned=false;closeDrawers();panels.close();
                if((id==='try-view'||id==='mega'&&!mega.active)&&activeUI().focused){
                    if(mega.active)mega.exit();else activeUI().focus(false);
                }
                if(mega.active)mega.exit();
                else if(id==='mega'||(!activeUI().focused&&prefs.get().immersion==='mega'))display.asMega(mega.enter);
                else {activeUI().focus(!activeUI().focused);mega.transition()}
                if(activeUI().focused)display.fullscreen();
                break;
            case 'write':
                flow.cancel();
                if(island())notebook.holdViewport();
                composer.pinWriting();
                if(body.dataset.jtInput)activeUI().showForm(true,true);
                else activeUI().showForm(!activeUI().peek,!activeUI().peek);
                break;
            case 'fold':prefs.patch({toolFold:!prefs.get().toolFold});update();break;
            case 'night':{
                const p=prefs.get(),target=appearance.get().night?p.light:p.dark;
                theme(target);break;
            }
            case 'auto':
                composer.releasePin();
                if(notebook.state().auto)notebook.pause(true);
                else{panels.close();notebook.auto()}
                break;
            case 'rate':
                if(rates.some(r=>r[0]===arg)){prefs.patch({pace:arg});update(false)}
                break;
            case 'slower':case 'faster':
                prefs.patch({speed:appearance.get().speed+(id==='faster'?2:-2),pace:'manual'});
                update(false);break;
            case 'recent':
                if(generating()){notify('回复生成完毕后即可跳转。');return}
                composer.releasePin();panels.close();flow.open();break;
            case 'resume':{
                const saved=notebook.state().restore;
                if(saved)route('jump',{id:saved.id,opts:{...saved,resume:true}});
                break;
            }
            case 'jump':
                if(generating()){notify('回复生成完毕后即可跳转。');return}
                composer.releasePin();
                panels.close();
                void notebook.jump(arg.id,arg.opts);break;
            case 'generating':
                flow.prepare();
                notebook.pause();shelf.close();pop.close();excerpts.hide();
                if(island()&&!mega.active)companion.focus(false);
                if(!appearance.get().side)panels.close();
                break;
        }
    }
    appearance=createAppearance({prefs,compact,listen,enabled:()=>enabled()&&!toolsOnly(),update,fonts,downloads});
    surface=createSurface({setView:display.focus,hold:()=>notebook?.holdViewport(),compact,prefs,listen,enabled:full,route,notify,update,adaptive:()=>enabled()&&kind==='fit'?companion:null});
    function applyRole(){
        if(!enabled())return;
        stage?.clear();sheets.cancel();pop.close();studio.reset();mega.exit();
        if(full())surface.wake();
        if(!starting){
            const previous=prefs.get();
            prefs.loadRole();
            if(island()||previous!==prefs.get()||prefs.slot()!==lastSlot||planFrame||planJob)update(false);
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
            if(autoOwned&&!prefs.get().autoFocus){autoOwned=false;activeUI().focus(false)}
            if(notebook.state().available&&prefs.get().autoFocus&&!activeUI().focused&&!generating()){
                if(prefs.get().immersion==='mega')mega.enter();else activeUI().focus(true);
                autoOwned=activeUI().focused;
            }
        });
    }
    notebook=journal({
        prefs,listen,on,notify,enabled,device:compact,typing:()=>composer?.holding()&&body.classList.contains('jt3-typing'),refreshTime:state=>{
            if(['toc','marks','story','companion'].includes(panels?.page()))panels.paint(state());
        },speed:()=>appearance.get().speed,showPlayer:el=>{if(!toolsOnly())surface.reveal(el)},
        paint:s=>{
            if(enabled()){
                if(island())companion.paint(s.auto);else surface.paint(s,appearance.get());
                panels?.paint(s);
            }
        },
        refresh:(reason,arg)=>{
            if(!enabled())return;
            if(reason==='change'){
                applyRole();stage?.sync();
                if(!toolsOnly()&&!starting)surface.decorate();
                if(!notebook.state().available&&activeUI().focused)activeUI().focus(false);
            }
            if(reason==='saved'||reason==='indexed'||reason==='jump')stage?.sync();
            if(reason==='history')return recall.history(arg);
            panels.refresh(reason,arg);
            if(full()&&reason==='saved')surface.paint(notebook.state(),appearance.get());
        }
    });
    // Opening a bottom sheet or changing tabs must not remeasure the story.
    function panelChange(){
        stage?.sync();
        const layout=appearance.get(),open=Boolean(panels.page());
        if(island()){
            panels.controls();companion.page(open);return;
        }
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
    panels=createPanels({modeView:panel=>studio?.paint(panel),pageGuide:page=>guide?.welcome(page),recent:()=>flow?.recent(),compact,panelChange,prefs,fonts,downloads,listen,enabled,journal:notebook,appearance,update,route,theme,notify});
    shelf=createShelf({scope:prefs.scope,listen,route,onOpen:()=>{notebook.pause();notebook.record();notebook.flush();panels.close()},
        afterClose:action=>{
            if(action!=='native'||!enabled())return;
            if(full())route('bar');
            const root=byId('rightNavHolder');
            if(!root?.querySelector('.openDrawer'))root?.querySelector('.drawer-toggle .drawer-icon')?.click();
        },notify});
    const shared={prefs,listen,on,enabled,notify,route,surface:{
        get focused(){return activeUI().focused},get peek(){return activeUI().peek},
        get running(){return activeUI().running},showForm:(...args)=>{if(!mega.active||args[0])activeUI().showForm(...args)},
        restore:()=>activeUI().focus(true)
    },journal:notebook,closePanel:()=>panels.close()};
    pop=createDialog(shared);
    guide=createGuide({...shared,pop,toolsOnly,panel:panels.panel});
    const recall=createRecall({...shared,pop});
    const mega=createMega({...shared,pop,activeUI,chat,panels});
    const studio=createStudio({...shared,pop,recall,panels});
    const story=createStory({...shared,pop,recall,studio});
    const comfort=createComfort({...shared,pop,appearance,update});
    flow=createFlow({...shared,changed:()=>{if(enabled()&&panels?.page()==='toc')panels.controls()}});
    composer=createComposer({...shared,pop});
    const sheets=deferredSheets({...shared,chat,pop,composer,downloads,fonts,toolsOnly,studio,appearance,update,panels});
    stage=stageLoader({...shared,chat,pop,studio,recall,toolsOnly,panels,appearance,update,fonts,downloads,audit,restoreInk:()=>bridge.reset(true)});
    excerpts=createExcerpts({...shared,pop,composer,story});
    function applyView(){
        const view=pendingView;
        pendingView=null;
        view?.apply();
    }
    function leave(){
        clearPlan();
        if(!active){compact.clear();return}
        if(chat.isConnected)notebook.record(pendingView?.at);
        stage?.clear();sheets.cancel();studio.reset();mega.clear();display.clear();active=false;lastLook='';notebook.leave();
        cancelWork(autoFrame);pop.close();panels.close();shelf.close();
        fonts.activate(null);fonts.activate(null,true);
        frames.clear();prose.clear();composer.clear();flow.clear();excerpts.clear();recall.clear();
        if(island()){companion.clear();if(kind==='fit')surface.clearAdaptive()}else surface.clear();
        appearance.clear();
        for(const cl of [...body.classList])if(cl.startsWith('jt2-'))body.classList.remove(cl);
        compact.clear();
        for(const el of [panels.panel,panels.font,panels.file,shelf.dialog])el.remove();
        lastSlot='';autoOwned=false;stateChanged(false);
    }
    function layoutError(error){
        pendingView=null;layoutFailed=true;
        audit.log('设备布局未能载入','error');
        console.warn('[星邪书房] 设备界面加载失败',error);
        if(!active)compact.clear();
        globalThis.toastr?.warning('书房界面载入失败，请在扩展设置中重新连接。');
        stateChanged(active);
    }
    function sync(){
        if(disposed)return;
        const native=isTheme();
        markActive(byId('themes'),native);
        const nextKind=bridge.resolve(native);
        if(kind!==nextKind&&(island()||['tools','fit','off'].includes(nextKind))){
            if(active&&!pendingView)pendingView=notebook.changingLayout();
            leave();
        }
        kind=nextKind;
        bridge.refresh();
        if(kind==='off'){pendingView=null;layoutFailed=false;stateChanged(false);return}
        if(island()){
            if(active){update(false);applyView();return}
            try{
                active=true;starting=true;layoutFailed=false;
                prefs.loadRole();companion.mount(panels.panel,shelf.dialog,kind,panels.file,panels.font);
                composer.mount();excerpts.mount();flow.mount();
                update(false);notebook.start();applyView();stateChanged(true);
            }catch(error){leave();layoutError(error)}finally{starting=false}
            return;
        }
        compact.load(swapped=>{
            if(disposed||kind==='off'||island())return;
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
                    if(open)panels.open(open);
                    else update();
                }else update();
            }
            applyView();
            if(swapped||layoutFailed){layoutFailed=false;stateChanged(true)}
        },layoutError);
    }
    function schedule(){
        if(!scheduled)scheduled=deferFrame(()=>{scheduled=0;sync()});
    }
    // Host loaders may announce the same native theme again on startup.
    // Only an actual theme change can replace this device's reading recipe.
    const restoreNames=watchThemes(byId('themes'),()=>{schedule();audit.themesChanged?.()});
    let hostTheme=byId('themes')?.value;
    // Capture while the original chat is still laid out, before ST's handlers.
    listen(byId('themes'),'change',e=>{
        if(enabled()&&e.target.value!==hostTheme)pendingView=notebook.changingLayout();
    },{capture:true});
    listen(byId('themes'),'change',()=>{
        const value=byId('themes')?.value;
        if(!switching&&value!==hostTheme){
            if(namedLook(value)&&isTheme()){
                bridge.reset();
                if(enabled())prefs.patch({tint:'native',paper:'match',art:'match',auto:'off'});
            }
        }
        hostTheme=value;
        schedule();
    });
    const observer=new MutationObserver(schedule);
    if(byId('custom-style'))observer.observe(byId('custom-style'),{childList:true,subtree:true,characterData:true});
    const layoutMode=()=>[body.classList.contains('movingUI'),body.classList.contains('waifuMode')].join('/');
    previousLayout=layoutMode();
    const bodyWatch=new MutationObserver(()=>{
        mega.syncFloats();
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
            if(!island()&&compact.current!==compact.wanted())sync();
            else if(island()||!appearance.resizeKeyboard())update();
        });
    }
    listen(window,'resize',resize);
    listen(window.visualViewport,'resize',resize);
    // The host listens for library swipe events anywhere inside #sheld.
    // Keep horizontal tool scrolling and text selection from requesting a reply.
    function safeSwipe(e){
        if(!enabled()||!compact.matches||!compact.touch||!prefs.get().safeTouch||!e.target.closest?.('#sheld'))return;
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
        else if(activeUI().focused){
            if(mega.active)mega.exit();else if(activeUI().peek&&!body.dataset.jtInput)activeUI().showForm(false);else activeUI().focus(false);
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
            observer.disconnect();bodyWatch.disconnect();restoreNames();cancelWork(scheduled);cancelWork(resizeJob);
            for(const remove of off)remove();
            stage?.destroy();guide.clear();notebook.destroy();panels.destroy();appearance.destroy();downloads.dispose();fonts.dispose();compact.destroy();
        }
    }
    try{sync();void fonts.restore()}catch(e){destroy();throw e}
    return {destroy,sync,enabled,inspect,imports,checkFrames:frames.sample,layoutFailed:()=>layoutFailed,open(){
        if(!enabled())return;
        closeDrawers();
        if(panels.page())panels.close();
        route(island()?'companion':'reading');
    }};
}
