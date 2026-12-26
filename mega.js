import {byId,generating} from './state.js';
import {make,btn,icon} from './ui.js';
import {blankArea as blank} from './immersive-display.js';
import {floatMask} from './float-mask.js';

// Use the same input, selection, IME and send/stop handlers as the host.
export function createMega({prefs,listen,on,enabled,route,journal,notify,pop,chat,activeUI,panels}){
    const body=document.body,area=byId('send_textarea'),row=byId('nonQRFormItems');
    const arrow=make('button','jt36-exit',icon('left',22));
    arrow.type='button';arrow.title='退出 MEGA 沉浸';arrow.setAttribute('aria-label',arrow.title);
    const tools=make('nav','jt36-float',[['toc','目录'],['marks','书签'],['archive','档案'],['reading','阅读'],['auto','滚读']]
        .map(([k,t])=>btn(k,t,t)).join(''));
    const floats=floatMask({prefs,enabled,pop,listen});
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let active=false,timer=0,tap=null,down=null,quiet=false;
    function hide(){if(!tools.hidden)tools.hidden=true;clearTimeout(timer);tap=null}
    function reveal(){
        if(!tools.hidden){hide();return}
        const rect=byId('send_form').getBoundingClientRect();
        tools.style.top=Math.max(6,rect.top-55)+'px';
        tools.style.left=rect.left+rect.width/2+'px';
        tools.querySelector('[data-jt=auto]').textContent=journal.state().auto?'暂停':'滚读';
        tools.hidden=false;timer=setTimeout(hide,4600);
    }
    // Blank space, not glyphs. Do not cancel native selections or card events.
    const point=e=>({x:e.clientX,y:e.clientY,t:e.timeStamp});
    const near=(a,b,limit)=>a&&Math.hypot(a.x-b.x,a.y-b.y)<limit&&b.t-a.t<370;
    listen(chat,'pointerdown',e=>{
        if(!active)return;
        down=e.isPrimary&&e.button===0&&blank(e)?point(e):null;
        if(!tools.hidden||!down)hide();
        // Edge can select a nearby word on the second mouse down in a margin.
        // Only reserve the second press of a confirmed blank-area gesture.
        if(down&&e.pointerType==='mouse'&&near(tap,down,36)&&e.cancelable)e.preventDefault();
    });
    listen(chat,'pointerup',e=>{
        if(!active)return;
        const p=point(e),ok=near(down,p,10);down=null;
        if(!ok||!blank(e)){tap=null;return}
        if(near(tap,p,36)){reveal();tap=null}else tap=p;
    },{passive:true});
    listen(chat,'pointercancel',()=>{down=tap=null},{passive:true});
    listen(chat,'scroll',()=>{if(active&&(!tools.hidden||tap))hide()},{passive:true});
    listen(tools,'click',e=>{
        const id=e.target.closest('button')?.dataset.jt;
        if(id){e.stopPropagation();hide();route(id==='reading'&&byId('jt32-tools')?.dataset.mode==='tools'?'preferences':id,{fromPanel:true})}
    });
    listen(arrow,'click',e=>{e.preventDefault();e.stopPropagation();exit()});
    listen(area,'focus',hide);
    listen(reduced,'change',()=>{if(enabled())settings(quiet)});
    on('MESSAGE_SENT',()=>{if(active&&prefs.get().hideIme&&document.activeElement===area&&!area.value)area.blur()});
    on('GENERATION_STARTED',(type,opts,dry)=>{
        if(!active||dry||type==='quiet')return;
        hide();if(prefs.get().hideIme&&document.activeElement===area&&!area.value)area.blur();
    });
    // If host editing, changing shells or a native control closes immersion, clean up too.
    listen(document,'focusin',e=>{if(active&&e.target.closest('#chat .edit_textarea,.drawer-content'))exit()});
    function settings(lite){
        quiet=lite;
        const p=prefs.get(),motion=lite||reduced.matches?'off':p.motionUI;
        if(body.dataset.jtMotion!==motion)body.dataset.jtMotion=motion;
        if(active){
            body.style.setProperty('--jt36-opacity',p.opacityMega+'%');
        }
        floats.sync();
    }
    function transition(){
        if(!prefs.get().focusMotion||body.dataset.jtMotion==='off')return;
        const el=byId('send_form');
        el?.animate?.([{opacity:.6,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:145,easing:'ease-out'});
    }
    function enter(){
        if(active||!enabled())return;
        if(!journal.state().available||generating()||!row?.isConnected||!area||byId('curEditTextarea')){
            notify('进入聊天并完成生成或编辑后即可使用。');return;
        }
        const ui=activeUI();
        journal.holdViewport();
        if(!ui.focused)ui.focus(true);
        if(!ui.focused)return;
        active=true;body.classList.add('jt36-mega');
        row.prepend(arrow);hide();(byId('jt32-tools')||body).append(tools);
        ui.showForm(true,false);settings(quiet);transition();
    }
    function exit(){
        if(!active)return;
        active=false;hide();floats.clear();down=null;
        body.classList.remove('jt36-mega');body.style.removeProperty('--jt36-opacity');
        arrow.remove();tools.remove();
        if(enabled()){
            panels.close();journal.holdViewport();activeUI().focus(false);transition();
        }
    }
    return {get active(){return active},enter,exit,settings,exceptions:floats.exceptions,syncFloats:floats.sync,transition,clear(){exit();floats.clear();delete body.dataset.jtMotion}};
}
