import {node,icon} from './ui.js';
import {read,write,clamp} from './state.js';

// This container is the only styling root in tools-only mode. It owns no host
// elements, never wraps chat content, and can be removed in a single operation.
export function createCompanion(scope,listen,route){
    const root=node('div','jt32-island jt2-active'),button=node('button','jt2-ui');
    root.id='jt32-tools';button.id='jt32-launch';button.type='button';
    button.setAttribute('aria-controls','jt2-panel');button.setAttribute('aria-expanded','false');
    const key=scope+'.launcher32',saved=read(key);
    let left=saved?.left===true,fraction=Number.isFinite(saved?.y)?clamp(saved.y,0,1):.64;
    let drag=null,suppress=false,status=null,old;
    function place(){
        const area=Math.max(0,innerHeight-120);
        button.style.insetInlineStart=left?'6px':'auto';button.style.insetInlineEnd=left?'auto':'6px';
        button.style.top=Math.round(56+area*fraction)+'px';
    }
    function paint(auto){
        if(status===auto)return;
        status=auto;
        const label=auto?'暂停滚读':'打开书房阅读工具';
        button.title=label+' · 可拖动';button.setAttribute('aria-label',label);
        button.innerHTML=icon(auto?'pause':'reading',21);
    }
    function page(open){
        button.hidden=!!open;
        button.setAttribute('aria-expanded',String(!!open));
    }
    function mount(panel,shelf){
        root.append(button,panel,shelf);document.body.append(root);
        place();page(false);paint(false);
    }
    function tint(sample){
        if(!sample||sample===old)return;
        old=sample;root.classList.toggle('jt2-dark',!!sample.dark);
        for(const [name,value] of Object.entries(sample.vars))root.style.setProperty(name,value);
        root.style.colorScheme=sample.dark?'dark':'light';
    }
    listen(button,'pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        suppress=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY};
        button.setPointerCapture(e.pointerId);
    });
    listen(button,'pointermove',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        if(!suppress&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<7)return;
        suppress=true;
        left=e.clientX<innerWidth/2;
        fraction=clamp((e.clientY-77)/Math.max(1,innerHeight-120),0,1);
        place();
    });
    listen(button,'pointerup',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        drag=null;if(suppress)write(key,{left,y:fraction});
    });
    listen(button,'lostpointercapture',()=>{drag=null});
    listen(button,'click',e=>{
        e.stopPropagation();
        if(suppress&&e.detail){suppress=false;return}
        route(status?'auto':'companion');
    });
    listen(window,'resize',()=>{if(root.isConnected)place()});
    return {root,mount,page,paint,tint,clear(){drag=null;suppress=false;root.remove()}};
}
