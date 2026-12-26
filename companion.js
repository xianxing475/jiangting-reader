import {node,icon,btn} from './ui.js';
import {read,write,clamp,byId,generating} from './state.js';

// Keep artwork, chat DOM, drawer positions and the host composer in the host's care.
// A manual popover avoids transforms and clipping on third-party shells.
export function createCompanion(scope,listen,route,notify,prefs,decorations,setView=()=>{}){
    const root=node('div','jt32-island jt2-active'),button=node('button','jt2-ui');
    const dock=node('div','jt2-ui'),body=document.body;
    dock.id='jt33-exits';
    // A real label lets the browser activate its own textarea on a deliberate
    // tap, including mobile hosts that suppress programmatic focus.
    dock.innerHTML='<label for="send_textarea" role="button" tabindex="0" data-jt="write" aria-label="打开书写栏" aria-expanded="false">'+icon('write',18)+'</label>'+
        btn('focus','退出沉浸',icon('exit',17)+'退出');
    const pen=dock.querySelector('label');
    root.id='jt32-tools';button.id='jt32-launch';button.type='button';
    button.setAttribute('aria-controls','jt2-panel');button.setAttribute('aria-expanded','false');
    const key=scope+'.launcher32',saved=read(key);
    let left=saved?.left===true,fraction=Number.isFinite(saved?.y)?clamp(saved.y,0,1):.64;
    let drag=null,suppress=false,status=null,old,tap=0,immersed=false,writing=false,opened=false;
    const view=window.visualViewport;
    // Only borrow the vertical extent during immersion. Keep ST's actual
    // scroller, scroll gestures, horizontal geometry and all message nodes.
    let column=null,alignFrame=0,dimTimer=0,observer=null,topCorrection=0;
    const metrics=['--jt33-reading-top','--jt33-reading-height','--jt33-top-correction'];
    function writeSize(prop,n){
        const v=Math.round(n*100)/100+'px';
        if(column.style.getPropertyValue(prop)!==v)column.style.setProperty(prop,v);
    }
    function fitHeight(){
        if(!immersed||!column||body.dataset.jtRetain)return;
        // Pinch-zoom must be able to pan over the existing page.
        const zoomed=view&&Math.abs(view.scale-1)>.02;
        const h=!zoomed&&view?.height||innerHeight;
        const y=!zoomed&&view?.offsetTop||0;
        writeSize(metrics[0],y);writeSize(metrics[1],h);
        if(alignFrame||zoomed)return;
        alignFrame=requestAnimationFrame(()=>{
            alignFrame=0;
            if(!immersed||!column||!column.isConnected||view&&Math.abs(view.scale-1)>.02)return;
            const delta=(view?.offsetTop||0)-column.getBoundingClientRect().top;
            // Some themes vertically translate an ancestor. Offset that
            // residual distance only, without stripping its X transform.
            if(Math.abs(delta)>1&&Math.abs(topCorrection+delta)<innerHeight){
                topCorrection+=delta;writeSize(metrics[2],topCorrection);
            }
        });
    }
    function freeHeight(){
        cancelAnimationFrame(alignFrame);alignFrame=0;topCorrection=0;
        observer?.disconnect();observer=null;
        if(column)for(const prop of metrics)column.style.removeProperty(prop);
        column=null;
    }
    function wake(){
        clearTimeout(dimTimer);root.classList.remove('jt33-dim');
        if(immersed&&!opened&&!writing&&!drag){
            dimTimer=setTimeout(()=>{
                if(immersed&&!opened&&!writing&&!drag)root.classList.add('jt33-dim');
            },2250);
        }
    }
    for(const el of [button,dock]){
        listen(el,'pointerenter',wake,{passive:true});
        listen(el,'pointerdown',wake,{passive:true});
        listen(el,'focusin',wake);
    }
    listen(byId('chat'),'pointerup',()=>{if(immersed&&getSelection()?.isCollapsed)wake()},{passive:true});
    listen(byId('chat'),'scroll',()=>{
        if(immersed&&!opened&&!writing&&!drag&&!root.classList.contains('jt33-dim')){
            clearTimeout(dimTimer);root.classList.add('jt33-dim');
        }
    },{passive:true});
    function place(){
        if(!root.isConnected)return;
        if(immersed)fitHeight();
        const w=view?.width||innerWidth,h=view?.height||innerHeight;
        const x=view?.offsetLeft||0,y=view?.offsetTop||0;
        const top=y+Math.min(56,h*.2)+Math.max(0,h-124)*fraction;
        root.classList.toggle('jt33-left',left);
        button.style.left=Math.round(x+(left?6:Math.max(0,w-50)))+'px';
        button.style.top=Math.round(top)+'px';
        for(const [name,value] of Object.entries({x,y,w,h})){
            const prop='--jt33-'+name,v=Math.floor(value)+'px';
            if(root.style.getPropertyValue(prop)!==v)root.style.setProperty(prop,v);
        }
    }
    function paint(auto){
        if(status===auto)return;
        status=auto;
        const label=auto?'暂停滚读':'打开书房阅读工具';
        button.title=label+' · 可拖动';button.setAttribute('aria-label',label);
        button.innerHTML=icon(auto?'pause':'reading',21);
    }
    function page(open){
        opened=!!open;wake();
        button.hidden=opened;dock.hidden=opened||!immersed;
        button.setAttribute('aria-expanded',String(opened));
    }
    function mount(panel,shelf,mode,file,font){
        root.dataset.mode=mode;
        root.append(button,dock,panel,shelf,file,font);
        if(typeof root.showPopover==='function')root.setAttribute('popover','manual');
        body.append(root);
        if(root.hasAttribute('popover')){
            try{root.showPopover()}catch{root.removeAttribute('popover')}
        }
        body.classList.add('jt33-external');body.classList.toggle('jt33-fit',mode==='fit');
        place();page(false);paint(false);
    }
    function tint(sample){
        if(!sample||sample===old)return;
        old=sample;root.classList.toggle('jt2-dark',!!sample.dark);
        for(const [name,value] of Object.entries(sample.vars))root.style.setProperty(name,value);
        root.style.colorScheme=sample.dark?'dark':'light';
    }
    function showForm(value,takeFocus=false){
        writing=immersed&&!!(value||body.dataset.jtInput);
        body.classList.toggle('jt33-peek',writing);
        if(immersed){fitHeight();wake()}
        pen.setAttribute('aria-label',writing?'收起书写栏':'打开书写栏');
        pen.setAttribute('aria-expanded',String(writing));
        if(!immersed)return;
        const area=byId('send_textarea');
        if(writing&&takeFocus)area?.focus({preventScroll:true});
        if(!writing&&document.activeElement===area)area.blur();
    }
    function focus(value){
        if(!root.isConnected)return;
        if(value&&(generating()||document.querySelector('#chat .edit_textarea'))){
            notify('完成编辑或生成后再进入沉浸。');return;
        }
        if(immersed===!!value)return;
        immersed=!!value;setView(immersed);
        if(immersed){
            column=byId('sheld');
            if(!column){immersed=false;setView(false);return}
            // Read the geometry only at entry and on viewport changes.
            fitHeight();
            if(typeof ResizeObserver!=='undefined'){
                observer=new ResizeObserver(fitHeight);observer.observe(column);
            }
        }
        body.classList.toggle('jt33-focus',immersed);
        if(!immersed)freeHeight();
        showForm(false);page(opened);decorations();
    }
    const activate=()=>{if(root.isConnected&&!button.hidden)route(status?'auto':'companion')};
    function cancel(){clearTimeout(tap);tap=0;drag=null}
    listen(button,'pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        cancel();suppress=false;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType!=='mouse',left,fraction};
        try{button.setPointerCapture(e.pointerId)}catch{/* Native click still works. */}
    });
    listen(button,'pointermove',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        if(!suppress&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<(drag.touch?14:7))return;
        suppress=true;
        left=e.clientX-(view?.offsetLeft||0)<(view?.width||innerWidth)/2;
        fraction=clamp((e.clientY-(view?.offsetTop||0)-78)/Math.max(1,(view?.height||innerHeight)-124),0,1);
        place();
    });
    listen(button,'pointerup',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const touch=drag.touch;drag=null;
        if(suppress){write(key,{left,y:fraction});wake();return}
        // Chrome may cancel click even after a successful pointerup on a tiny drift.
        // Prefer the native click, and never apply the deferred action twice.
        if(touch)tap=setTimeout(()=>{tap=0;suppress=true;activate()},90);
    });
    function abortDrag(){
        if(!drag)return;
        left=drag.left;fraction=drag.fraction;suppress=true;cancel();place();wake();
    }
    listen(button,'pointercancel',abortDrag);
    listen(button,'lostpointercapture',abortDrag);
    listen(button,'click',e=>{
        e.stopPropagation();cancel();
        if(suppress&&e.detail){suppress=false;return}
        activate();
    });
    listen(dock,'click',e=>{
        const key=e.target.closest('[data-jt]')?.dataset.jt;
        if(key==='write'&&(writing||pen.control!==byId('send_textarea')))e.preventDefault();
        if(key){e.stopPropagation();route(key)}
    });
    listen(pen,'keydown',e=>{
        if(!e.repeat&&!e.isComposing&&(e.key==='Enter'||e.key===' ')){
            e.preventDefault();e.stopPropagation();pen.click();
        }
    });
    listen(document,'focusin',e=>{
        if(immersed&&e.target.closest?.('#chat .edit_textarea,#top-settings-holder .drawer-content'))focus(false);
    });
    listen(document,'keydown',e=>{
        if(!root.isConnected||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing||e.defaultPrevented||
            e.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
        const action={KeyI:'focus',KeyR:'companion',KeyB:'marks'}[e.code];
        if(action){e.preventDefault();route(action)}
    });
    listen(window,'resize',place);listen(view,'resize',place);listen(view,'scroll',place);
    return {root,mount,page,paint,tint,focus,showForm,
        get focused(){return immersed},get peek(){return writing},get running(){return !!status},
        sync(){
            if(immersed&&body.dataset.jtInput&&!writing)showForm(true);
            if(immersed&&!body.dataset.jtRetain)fitHeight();
            body.setAttribute('data-jt2-shortcuts',prefs.get().shortcuts);if(generating()&&immersed&&!body.classList.contains('jt36-mega'))focus(false)},
        reset(){left=false;fraction=.64;write(key,{left,y:fraction});place();notify('悬浮按钮已移回右侧。')},
        clear(){
            cancel();suppress=false;focus(false);freeHeight();clearTimeout(dimTimer);root.classList.remove('jt33-dim');
            body.classList.remove('jt33-fit','jt33-external','jt33-focus','jt33-peek');
            body.removeAttribute('data-jt2-shortcuts');
            root.remove();old=null;
        }};
}
