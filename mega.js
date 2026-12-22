import {byId,read,write,generating} from './state.js';
import {make,btn,icon,node} from './ui.js';
import {action} from './dialogs.js';

// Use the same input, selection, IME and send/stop handlers as the host.
export function createMega({prefs,listen,on,enabled,route,journal,notify,pop,chat,activeUI,panels}){
    const body=document.body,area=byId('send_textarea'),row=byId('nonQRFormItems');
    const arrow=make('button','jt36-exit',icon('left',22));
    arrow.type='button';arrow.title='退出 MEGA 沉浸';arrow.setAttribute('aria-label',arrow.title);
    const tools=make('nav','jt36-float',[['toc','目录'],['marks','书签'],['archive','档案'],['reading','阅读'],['auto','滚读']]
        .map(([k,t])=>btn(k,t,t)).join(''));
    const saved=prefs.scope+'.allow36',stored=read(saved);
    const allow=new Set(Array.isArray(stored)?stored.filter(v=>typeof v==='string'):[]);
    const marked=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let active=false,timer=0,frame=0,watch=null,tap=null,down=null,quiet=false;
    const safe='#sheld,#top-settings-holder,#top-bar,#bg1,#bg2,#bg_custom,#chat,#form_sheld,#WorldInfo,#movingDivs,#character_popup,#toast-container,dialog,[role=dialog],[role=alert],[role=alertdialog],[role=listbox],[aria-modal=true],.drawer-content,.ui-autocomplete,.select2-container,.popup,.jt2-ui,#jt32-tools,[id^=jt2-],[id^=jt3-],[id^=jt33-],[id^=jt36-],script,style,link,meta';
    const tag=e=>e.id||[...e.classList].filter(k=>!/^jt|active|hidden/.test(k)).slice(0,2).join('.');
    function candidates(){
        const result=new Map();
        const visit=(el,depth)=>{
            if(!(el instanceof HTMLElement)||el.matches(safe)||el.contains(chat)||el.querySelector('dialog[open],[aria-modal=true],[role=alertdialog]'))return;
            const css=getComputedStyle(el);
            if(css.display==='none')return;
            const fixed=css.position==='fixed'||css.position==='absolute'&&parseInt(css.zIndex)>0;
            if(fixed){
                const r=el.getBoundingClientRect();
                if(r.width>0&&r.height>0&&r.width*r.height<innerWidth*innerHeight*.72&&
                    (css.pointerEvents!=='none'||el.querySelector('button,a,[role=button]'))){
                    result.set(el,tag(el)||tag(el.parentElement)||'未命名浮窗');return;
                }
            }
            if(depth>0)for(const sub of el.children)visit(sub,depth-1);
        };
        for(const el of body.children)visit(el,2);
        return result;
    }
    function unmask(){
        watch?.disconnect();watch=null;cancelAnimationFrame(frame);frame=0;
        for(const el of marked)el.removeAttribute('data-jt36-muted');
        marked.clear();
    }
    function scan(){
        frame=0;
        if(!active||!prefs.get().maskFloat)return;
        const current=candidates();
        for(const el of marked)if(!current.has(el)||allow.has(current.get(el))){
            el.removeAttribute('data-jt36-muted');marked.delete(el);
        }
        for(const [el,id] of current)if(!allow.has(id)&&!marked.has(el)){
            el.setAttribute('data-jt36-muted','');marked.add(el);
        }
    }
    function mask(){
        if(!active||!prefs.get().maskFloat){unmask();return}
        if(watch)return;
        scan();
        watch=new MutationObserver(changes=>{
            if(!frame&&changes.some(x=>x.target===body?x.type==='childList':!x.target.closest(safe)))frame=requestAnimationFrame(scan);
        });
        watch.observe(body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style','open']});
    }
    function exceptions(){
        const list=new Set([...allow,...candidates().values()]);
        pop.open('exceptions','悬浮窗例外名单',(main,end)=>{
            main.append(node('p','jt2-muted',list.size?'勾选在 MEGA 中仍要显示的浮窗。':'暂未发现常驻浮窗。请先打开要保留的插件。'));
            const draft=new Set(allow);
            for(const id of list){
                const label=node('label','jt34-check'),box=node('input');
                box.type='checkbox';box.checked=allow.has(id);
                box.onchange=()=>box.checked?draft.add(id):draft.delete(id);
                label.append(box,id.slice(0,64));main.append(label);
            }
            end.append(action('保存',()=>{
                if(!write(saved,[...draft])){notify('未能保存例外名单。');return}
                allow.clear();for(const id of draft)allow.add(id);scan();pop.close();
            },'jt2-filled'));
        });
    }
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
    const blank=e=>{
        const el=e.target;
        if(!el.matches('#chat,.mes,.mes_block,.mes_text,p,blockquote')||el.closest('button,a,details,pre,[onclick],[contenteditable],[role=button],.mes_edit_buttons')||
           !getSelection()?.isCollapsed||document.querySelector('dialog[open],#jt2-excerpt:not([hidden])'))return false;
        if(el.matches('p,blockquote,.mes_text')){
            const range=document.createRange();range.selectNodeContents(el);
            for(const r of range.getClientRects())if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return false;
        }
        return true;
    };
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
            mask();
        }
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
        active=false;hide();unmask();down=null;
        body.classList.remove('jt36-mega');body.style.removeProperty('--jt36-opacity');
        arrow.remove();tools.remove();
        if(enabled()){
            panels.close();journal.holdViewport();activeUI().focus(false);transition();
        }
    }
    return {get active(){return active},enter,exit,settings,exceptions,transition,clear(){exit();delete body.dataset.jtMotion}};
}
