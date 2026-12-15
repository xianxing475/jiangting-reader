/* 江汀书房 · SillyTavern 1.18.0
 * No model calls, chat rewrites, telemetry, or remote assets. */
import {getCurrentUserHandle} from '/scripts/user.js';
import {rates} from './presets.js';
import {looks} from './palettes.js';
import {byId,ctx,read,write,hash,keyRoot,look,fontStore,preferenceStore,generating} from './state.js';
import {createAppearance,isTheme,selectTheme} from './appearance.js';
import {createPanels} from './panels.js';
import {createSurface} from './surface.js';
import {journal} from './journal.js';
import {createShelf} from './shelf.js';
import {createDialog} from './dialogs.js';
import {createFlow} from './flow.js';
import {createComposer} from './compose.js';
import {createExcerpts} from './excerpts.js';
import {createCompare} from './compare.js';

let cleanup=null,setup=null;
const stampKey=()=>keyRoot+'.'+hash(getCurrentUserHandle())+'.installed';
async function provision(){
    const selector=byId('themes');if(!selector?.options.length)return;
    const has=name=>Array.from(selector.options).some(o=>o.value===name);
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
            added++;
        }
        write(stampKey(),true);
        if(added)globalThis.toastr?.success('刷新后到「用户设置 → UI 主题」选择一款江汀主题。','已补齐江汀书房主题',{timeOut:10000});
    }catch(err){
        console.warn('[江汀书房] 主题安装未完成',err);
        globalThis.toastr?.warning('请刷新重试，也可从书房的 themes 文件夹手动导入缺少的主题。','江汀书房');
    }
}
export function install(){
    if(!setup)setup=provision().finally(()=>{setup=null});
    return setup;
}
export function deactivate(){cleanup?.();cleanup=null}
export function activate(){
    if(cleanup||!byId('chat')||!byId('themes')||!byId('send_form'))return;
    const body=document.body,compact=matchMedia('(max-width: 1000px)');
    const controller=new AbortController(),off=[];
    const listen=(el,name,fn,options={})=>el?.addEventListener(name,fn,{...options,signal:controller.signal});
    function on(name,fn){
        const c=ctx(),event=c.eventTypes[name];if(!event)return;
        c.eventSource.on(event,fn);off.push(()=>c.eventSource.removeListener(event,fn));
    }
    let active=false,disposed=false,switching=false,scheduled=0,resizeJob=0;
    let notebook,panels,surface,shelf,appearance,lastSlot,previousLayout;
    let pop,composer,excerpts,flow,compare,autoFrame=0,autoOwned=false;
    const enabled=()=>active&&!disposed;
    function notify(message){
        if(!enabled())return;
        if(panels?.page())panels.flash(message);
        else surface?.message(message);
    }
    const prefs=preferenceStore(getCurrentUserHandle(),compact,notify);
    const fonts=fontStore(prefs.scope,picked=>{
        if(picked)prefs.patch({font:'local'});
        if(!fonts.name&&prefs.get().font==='local')prefs.patch({font:'song'});
        if(enabled())update();
    },notify);
    function closeDrawers(){
        for(const el of document.querySelectorAll('#top-settings-holder > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)'))
            el.parentElement.querySelector(':scope > .drawer-toggle')?.click();
    }
    function update(preserve=true){
        if(!enabled())return;
        const pin=preserve&&!notebook.state().busy&&!generating()?notebook.anchor(true):null;
        if(prefs.slot()!==lastSlot){lastSlot=prefs.slot();prefs.loadRole();surface.nativeBar(prefs.get().dockNative)}
        const layout=appearance.paint(Boolean(panels.page()));
        panels.controls();surface.sync(panels.page(),layout,notebook.state());
        composer.sync();excerpts.sync();flow.sync();
        if(pin)notebook.settle(pin);
        notebook.progress(false);
    }
    function theme(value,respect=false){
        const known=look(value)||looks.find(v=>v.name===value);
        if(!known&&respect){update();return}
        const before=notebook.anchor(true);
        if(known&&!respect){
            const slot=known.dark?'dark':'light';
            prefs.patch({tint:'native',paper:'match',art:'match',auto:'off',[slot]:known.id});
        }
        if(known&&prefs.linked()){
            prefs.switchScheme(known.id);update();return;
        }
        switching=true;
        try{
            appearance.fallback('');
            const selected=selectTheme(known?.name||value);
            if(!selected&&known){
                appearance.fallback(known.id);
                notify('已在本页预览。刷新后可选用已安装的主题。');
            }
        }finally{switching=false}
        sync();
        if(enabled()&&before&&!generating())notebook.settle(before);
    }
    function route(id,arg={}){
        if(!enabled())return;
        switch(id){
            case 'plans':case 'reading':case 'toc':case 'marks':case 'art':case 'rp':case 'options':case 'tools':case 'profiles':case 'hub':
                if(id==='reading'&&!arg.fromPanel)id='plans';
                if(!arg.fromPanel&&(panels.page()===id||id==='plans'&&['reading','art','rp','options','profiles','tools'].includes(panels.page()))){panels.close();return}
                if(generating()&&!appearance.get().side){notify('生成时保留停止按钮，完成后可打开面板。');return}
                if(notebook.state().auto)notebook.pause(true);
                if(id==='hub')notebook.record();
                closeDrawers();
                if(surface.desktop&&surface.native&&!prefs.get().dockNative)surface.nativeBar(false);
                panels.open(id);break;
            case 'close':panels.close();break;
            case 'review':void flow.review();break;
            case 'compare':compare.open();break;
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
            case 'write':surface.showForm(!surface.peek,!surface.peek);break;
            case 'fold':prefs.patch({toolFold:!prefs.get().toolFold});update();break;
            case 'night':{
                const p=prefs.get(),target=appearance.get().night?p.light:p.dark;
                theme(target);break;
            }
            case 'auto':
                if(notebook.state().auto)notebook.pause(true);
                else{panels.close();notebook.auto()}
                break;
            case 'rate':
                if(rates.some(r=>r[0]===arg)){prefs.patch({pace:arg});update(false)}
                break;
            case 'slower':case 'faster':
                prefs.patch({speed:appearance.get().speed+(id==='faster'?2:-2),pace:'manual'});
                update(false);break;
            case 'add-mark':panels.open('marks');panels.editor();break;
            case 'top':case 'bottom':{
                const s=notebook.state();
                if(!s.available){notify('请先打开一段聊天。');return}
                if(id==='bottom'&&generating()){
                    // Only an explicit tap may move the reader during a stream.
                    // The host owns all subsequent scrolling, including auto-scroll off.
                    flow.clearTrip();notebook.settle({end:true});break;
                }
                route('jump',{id:id==='top'?0:s.count-1,opts:{end:id==='bottom'}});break;
            }
            case 'resume':{
                const saved=notebook.state().restore;
                if(saved)route('jump',{id:saved.id,opts:{...saved,resume:true}});
                break;
            }
            case 'jump':
                if(generating()){notify('回复生成完毕后即可跳转。');return}
                if(!arg.opts?.resume&&!arg.opts?.confirmed){
                    if(arg.opts?.end)flow.clearTrip();
                    else if(arg.id!==notebook.state().position.id)flow.remember();
                }
                panels.close();
                void notebook.jump(arg.id,arg.opts);break;
            case 'generating':
                notebook.pause();shelf.close();pop.close();
                if(!appearance.get().side)panels.close();
                break;
        }
    }
    appearance=createAppearance({prefs,compact,listen,enabled,update,fonts});
    surface=createSurface({prefs,listen,enabled,route,notify,update});
    function applyRole(){
        if(!enabled())return;
        pop.close();surface.wake();prefs.loadRole();update(false);
        cancelAnimationFrame(autoFrame);
        autoFrame=requestAnimationFrame(()=>{
            if(!enabled())return;
            if(autoOwned&&!prefs.get().autoFocus){autoOwned=false;surface.focus(false)}
            if(notebook.state().available&&prefs.get().autoFocus&&!surface.focused&&!generating()){
                surface.focus(true);autoOwned=surface.focused;
            }
        });
    }
    notebook=journal({
        prefs,listen,on,notify,enabled,speed:()=>appearance.get().speed,showPlayer:el=>surface.reveal(el),
        paint:s=>{
            if(enabled()){surface.paint(s,appearance.get());panels?.paint(s)}
        },
        refresh:(reason,arg)=>{
            if(!enabled())return;
            if(['indexed','change','saved'].includes(reason))surface.chapters(notebook.titles());
            if(reason==='change'){
                applyRole();
                surface.decorate();
                if(!notebook.state().available&&surface.focused)surface.focus(false);
            }
            panels.refresh(reason,arg);
            if(reason==='saved')surface.paint(notebook.state(),appearance.get());
        }
    });
    panels=createPanels({prefs,fonts,listen,enabled,journal:notebook,appearance,update,route,theme,notify});
    shelf=createShelf({scope:prefs.scope,listen,onOpen:()=>{notebook.pause();notebook.record();notebook.flush();panels.close()},
        afterClose:action=>{
            if(action!=='native'||!enabled())return;
            route('bar');
            const root=byId('rightNavHolder');
            if(!root?.querySelector('.openDrawer'))root?.querySelector('.drawer-toggle .drawer-icon')?.click();
        },notify});
    const shared={prefs,listen,on,enabled,notify,route,surface,journal:notebook,closePanel:()=>panels.close()};
    pop=createDialog(shared);
    flow=createFlow(shared);
    composer=createComposer({...shared,pop});
    excerpts=createExcerpts({...shared,pop,composer});
    compare=createCompare({...shared,pop});
    function leave(){
        if(!active)return;
        notebook.record();active=false;notebook.leave();
        cancelAnimationFrame(autoFrame);pop.close();composer.clear();flow.clear();excerpts.clear();
        panels.close();shelf.close();surface.clear();appearance.clear();
        for(const el of [panels.panel,panels.font,panels.file,shelf.dialog])el.remove();
        for(const cl of [...body.classList])if(cl.startsWith('jt2-'))body.classList.remove(cl);
        lastSlot='';autoOwned=false;
    }
    function sync(){
        if(disposed)return;
        if(!isTheme()){leave();return}
        if(!active){
            active=true;
            if(body.classList.contains('jtr-open'))byId('jt-reader-panel')?.querySelector('[data-action=close]')?.click();
            body.classList.add('jt2-active');
            body.append(panels.panel,panels.file,panels.font,shelf.dialog);
            prefs.loadRole();surface.mount();composer.mount();excerpts.mount();flow.mount();update(false);notebook.start();
        }else update();
    }
    function schedule(){
        cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(sync);
    }
    listen(byId('themes'),'change',()=>{
        if(!switching){
            appearance.fallback('');
            if(looks.some(t=>t.name===byId('themes').value))prefs.patch({tint:'native',paper:'match',art:'match',auto:'off'});
        }
        schedule();
    });
    const observer=new MutationObserver(schedule);
    if(byId('custom-style'))observer.observe(byId('custom-style'),{childList:true,subtree:true,characterData:true});
    observer.observe(byId('themes'),{childList:true,subtree:true});
    const layoutMode=()=>[body.classList.contains('movingUI'),body.classList.contains('waifuMode')].join('/');
    previousLayout=layoutMode();
    const bodyWatch=new MutationObserver(()=>{
        if(previousLayout!==layoutMode()){previousLayout=layoutMode();schedule()}
    });
    bodyWatch.observe(body,{attributes:true,attributeFilter:['class']});
    function resize(){
        if(!enabled())return;
        cancelAnimationFrame(resizeJob);
        resizeJob=requestAnimationFrame(()=>{if(enabled())update()});
    }
    listen(window,'resize',resize);listen(compact,'change',resize);
    listen(window.visualViewport,'resize',resize);
    // The host listens for library swipe events anywhere inside #sheld.
    // Keep horizontal tool scrolling and text selection from requesting a reply.
    function safeSwipe(e){
        if(!enabled()||!prefs.get().safeTouch||!e.target.closest?.('#sheld'))return;
        const target=e.target,inside=target.closest('#chat>.mes');
        if(target.closest('.jt2-ui,#form_sheld,.mes_edit_buttons,.mes_buttons,textarea,pre,code,table,details,[contenteditable]')||
            inside&&(!inside.classList.contains('last_mes')||!getSelection()?.isCollapsed))e.stopPropagation();
    }
    for(const type of ['swiped-left','swiped-right'])listen(window,type,safeSwipe,{capture:true});
    listen(window.visualViewport,'scroll',()=>{if(body.classList.contains('jt2-keyboard'))resize()});
    listen(document,'focusout',()=>{if(body.classList.contains('jt2-keyboard'))resize()});
    listen(document,'keydown',e=>{
        if(!enabled()||e.isComposing||e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]'))return;
        if(panels.page())panels.close();
        else if(surface.focused){
            if(surface.peek)surface.showForm(false);else surface.focus(false);
        }else if(notebook.state().auto)notebook.pause(true);
        else if(surface.desktop&&surface.native&&!document.querySelector('.drawer-content.openDrawer'))surface.nativeBar(false);
        else return;
        e.preventDefault();e.stopPropagation();
    });
    listen(document,'click',e=>{
        if(!enabled()||!panels.page()||e.target.closest('.jt2-ui'))return;
        panels.close();
    },{capture:true});
    listen(document,'focusin',e=>{
        if(!enabled()||!panels.page()||e.target.closest('.jt2-ui'))return;
        if(e.target.closest('#send_form,.mes_edit_buttons,.drawer-content'))panels.close();
    });
    on('APP_READY',()=>{schedule();if(!read(stampKey()))void install()});
    on('GENERATION_STARTED',(type,options,dry)=>{if(enabled()&&!dry&&!['quiet','impersonate'].includes(type))route('generating')});
    on('GENERATION_ENDED',()=>{if(enabled())surface.gen()});
    cleanup=()=>{
        leave();disposed=true;controller.abort();
        observer.disconnect();bodyWatch.disconnect();cancelAnimationFrame(scheduled);cancelAnimationFrame(resizeJob);
        for(const remove of off)remove();
        notebook.destroy();panels.destroy();appearance.destroy();fonts.dispose();
    };
    sync();void fonts.restore();
}
