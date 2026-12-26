import {viewFor} from './views.js';

// Keep the host theme tags in place. Removing our override restores even a
// theme that changed while the reader was open.
export function immersiveDisplay({prefs,compact,enabled,listen,notify,toolsOnly}){
    const root=document.documentElement,body=document.body;
    const tint=document.createElement('meta');
    tint.name='theme-color';tint.dataset.jt39='paper';
    let mode='',owned=false,pending=false,lastPage='',forced='';
    const handset=()=>compact.matches||compact.touch;
    const wantsFull=()=>!!mode&&enabled()&&!toolsOnly()&&handset()&&prefs.get().statusBar==='full';
    function release(){
        if(owned&&document.fullscreenElement===root)document.exitFullscreen()?.catch(()=>{});
        owned=false;
    }
    function fullscreen(){
        if(!wantsFull()||document.fullscreenElement||pending)return;
        const fallback=()=>{if(wantsFull())notify('当前窗口无法全屏，已尝试让状态栏跟随纸色。')};
        if(!root.requestFullscreen||document.fullscreenEnabled===false)return fallback();
        pending=true;
        try{
            root.requestFullscreen({navigationUI:'hide'}).then(()=>{
                owned=document.fullscreenElement===root;
                if(!wantsFull())release();
            },fallback).finally(()=>{pending=false});
        }catch{pending=false;fallback()}
    }
    listen(document,'fullscreenchange',()=>{if(document.fullscreenElement!==root)owned=false});
    function color(layout){
        const p=prefs.get();
        if(!enabled()||!handset()||p.statusBar==='system'||toolsOnly()){
            tint.remove();lastPage='';
        }else{
            const page=layout?.palette?.vars?.['--jt-page'];
            if(!page){tint.remove();lastPage='';release();return}
            if(page!==lastPage){lastPage=page;tint.content=page}
            const first=document.head.querySelector('meta[name="theme-color" i]');
            if(first!==tint)document.head.insertBefore(tint,first);
        }
        if(!wantsFull())release();
    }
    function flag(name,value){
        if(value){if(body.dataset[name]!==value)body.dataset[name]=value}
        else if(name in body.dataset)delete body.dataset[name];
    }
    function sync(){
        const v=mode&&viewFor(prefs.get(),mode);
        flag('jtView',mode);
        flag('jtRetain',v&&v.top?'top':'');
        flag('jtInput',v&&v.input?'pinned':'');
        flag('jtBar',v&&v.bar);
        flag('jtHide',v&&['avatars','actions','markers','weather','progress'].filter(key=>!v[key]).join(' '));
        if(!wantsFull())release();
    }
    function focus(active){
        mode=active?(forced||prefs.get().immersion):'';
        sync();
    }
    return {focus,sync,color,fullscreen,
        // The lightning button can open MEGA without changing the saved default.
        asMega(activate){forced='mega';try{activate()}finally{forced=''}},
        clear(){focus(false);lastPage='';tint.remove()}};
}

// A small, always reachable handle is left in the footer's own layout slot.
// Never obscure the host's stop, text selection, keyboard, or hot actions.
export function retractableBar({chat,foot,listen,hold,enabled}){
    const body=document.body;
    let idle=0,down=null,current='',open=false;
    const policy=()=>enabled()&&body.classList.contains('jt2-focus')&&body.dataset.jtBar;
    const folded=()=>foot.hasAttribute('data-folded');
    function set(value){
        if(folded()===value)return;
        hold();foot.toggleAttribute('data-folded',value);
    }
    function retract(){
        idle=0;
        if(!['auto','handle'].includes(policy())||open||body.matches('.jt2-keyboard,.jt2-working,.jt3-typing')||
            foot.matches('.is-rolling,.jt2-tuning,:has(:focus-visible)')||document.querySelector('dialog[open]')||
            document.activeElement?.closest('#form_sheld')||getSelection()?.isCollapsed===false)return;
        set(true);
    }
    function wake(){
        clearTimeout(idle);
        const mode=policy();
        if(!mode||mode==='gesture'||mode==='fixed'||open)return;
        set(false);idle=setTimeout(retract,mode==='handle'?3200:4400);
    }
    function sync(page){
        const mode=policy();
        if(current===mode&&open===!!page)return;
        clearTimeout(idle);current=mode;open=!!page;
        if(mode==='handle'&&!page)retract();
        else if(mode==='auto'&&!page)wake();
        else set(false);
    }
    // A real tap in a margin or between lines. No cancellation of clicks,
    // drags, text selection, card gestures or links.
    listen(chat,'pointerdown',e=>{
        down=e.isPrimary&&e.button===0&&folded()?[e.clientX,e.clientY,e.timeStamp]:null;
    },{passive:true});
    listen(chat,'pointercancel',()=>{down=null},{passive:true});
    listen(chat,'click',e=>{
        const a=down;down=null;
        if(!a||!folded()||e.defaultPrevented||e.timeStamp-a[2]>440||Math.hypot(a[0]-e.clientX,a[1]-e.clientY)>9||
            !blankArea(e))return;
        wake();
    });
    listen(foot,'click',e=>{
        if(e.target.closest('.jt39-handle')){
            wake();
            if(!e.detail)foot.querySelector('.jt2-out')?.focus({preventScroll:true});
        }
    });
    // Do not hide a button between pointerdown and the subsequent click.
    listen(foot,'pointerdown',()=>clearTimeout(idle),{passive:true});
    for(const name of ['pointerup','pointercancel','focusout'])listen(foot,name,e=>{
        if(!folded()&&!e.target.closest('.jt39-handle'))wake();
    },{passive:true});
    listen(document,'focusout',e=>{if(e.target.closest?.('#form_sheld'))wake()});
    listen(document,'selectionchange',()=>{
        if(current&&!idle&&!folded()&&!open&&getSelection()?.isCollapsed)wake();
    });
    listen(document,'close',()=>{if(!folded())wake()},{capture:true});
    return {sync,wake,clear(){
        clearTimeout(idle);current='';down=null;open=false;foot.removeAttribute('data-folded');
    }};
}

export function blankArea(e){
    const el=e.target;
    if(!el.matches?.('#chat,.mes,.mes_block,.mes_text,p,blockquote')||
        el.closest('button,a,details,pre,[onclick],[contenteditable],[role=button],.mes_edit_buttons')||
        !getSelection()?.isCollapsed||document.querySelector('dialog[open],#jt2-excerpt:not([hidden])'))return false;
    if(el.matches('p,blockquote,.mes_text')){
        const range=document.createRange();range.selectNodeContents(el);
        for(const r of range.getClientRects())if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return false;
    }
    return true;
}
