import {lightning,make,icon,btn,tool} from './ui.js';
import {defaults} from './state.js';

export function attach({panel,foot,entrance,form,listen,route,view,tap,wake,hide,show}){
    const dock=make('nav','jt2-dock','');
    dock.setAttribute('aria-label','书房工具栏');
    const footer=document.createElement('footer');
    footer.innerHTML='<small id="jt2-hint"></small>'+btn('done','完成','完成','jt2-filled');
    panel.append(footer);
    const expand=document.createElement('button');
    expand.className='jt3-expand';expand.type='button';
    expand.innerHTML=icon('up',16)+'展开设置';
    panel.querySelector('header').append(expand);
    let overlays=false;
    const restore=()=>{if(panel.dataset.sheet==='preview')delete panel.dataset.sheet};
    listen(expand,'click',restore);
    listen(panel,'jt3expand',restore);
    listen(panel,'jt3preset',()=>{
        if(overlays&&panel.dataset.page==='plans'){
            panel.dataset.sheet='preview';
            panel.querySelector('.jt2-content').scrollTop=0;
        }
    });
    entrance.innerHTML=icon('reading',20)+'<span>书房</span>';entrance.dataset.jt='return';
    entrance.title='返回书房工具';entrance.setAttribute('aria-label',entrance.title);
    document.body.append(dock);
    listen(dock,'click',tap);listen(entrance,'click',tap);
    listen(dock,'pointerenter',wake,{passive:true});listen(dock,'focusin',wake);
    listen(form,'pointerenter',wake);listen(form,'pointerleave',hide);
    listen(foot,'pointerleave',hide);
    listen(foot,'pointermove',e=>{
        const v=view();if(!v.focused||v.peek||v.generating||e.pointerType!=='mouse'||v.page)return;
        if(e.clientY>innerHeight-8)show(true);
    },{passive:true});
    listen(document,'keydown',e=>{
        if(e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable]')||e.isComposing||!e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
        if(document.querySelector('dialog[open]'))return;
        const action={KeyR:'reading',KeyI:'focus',KeyB:'marks'}[e.code];
        if(action){e.preventDefault();route(action)}
    });
    // A floating control from another extension may cover a button in a narrow
    // window. Move only our rail, using free space outside the reading column.
    let placement=0;
    function place(){
        placement=0;
        if(!dock.isConnected||!dock.offsetWidth||document.querySelector('dialog[open]'))return;
        if(document.body.matches('.jt2-open,.jt2-focus')){dock.style.removeProperty('translate');return}
        const prev=parseFloat(dock.style.translate)||0;
        const r=dock.getBoundingClientRect(),base=r.left-prev;
        const midpoints=[...dock.querySelectorAll('button')].map(b=>{
            const box=b.getBoundingClientRect();
            return box.height?box.y+box.height/2:null;
        }).filter(y=>y!=null&&y>=r.top&&y<=r.bottom);
        function free(left){
            if(left<4||left+r.width>innerWidth-4)return false;
            const x=left+r.width/2;
            return midpoints.every(y=>{
                const top=document.elementFromPoint(x,y);
                return top&&(dock.contains(top)||top===document.body||top===document.documentElement||
                    top.closest('#bg1,#bg2,#bg_custom,#jt2-weather'));
            });
        }
        let offset=0;
        if(!free(base)){
            const paper=document.getElementById('sheld')?.getBoundingClientRect();
            if(paper?.width){
                const next=[innerWidth-r.width-6,paper.left-r.width-8,6]
                    .find(x=>(x+r.width<=paper.left-3||x>=paper.right+3)&&free(x));
                if(next!=null)offset=next-base;
            }
        }
        if(offset!==prev)dock.style.translate=offset?offset+'px':'';
    }
    function reposition(){
        if(!placement)placement=requestAnimationFrame(place);
    }
    listen(window,'resize',reposition,{passive:true});
    let signature='',highlight='',placed='';
    function render(page,layout,p){
        overlays=!layout.side&&layout.standard&&layout.screenHeight>=360;
        if(!overlays||page!=='plans')restore();
        const order=p.order||defaults,v=view();
        const sig=[...order,layout.night,v.running,v.focused,layout.icons].join('.');
        if(sig!==signature){
            signature=sig;highlight=null;
            const group=k=>['shelf','toc','marks'].includes(k)?1:k==='bar'?3:2;
            dock.innerHTML=order.map((k,i)=>{
                const badge=k==='night'&&layout.night?'day':k==='focus'&&v.focused?'exit':k==='auto'&&v.running?'pause':k;
                return (i&&group(order[i-1])!==group(k)?'<i aria-hidden="true"></i>':'')+tool(k,badge)+(k==='focus'&&!v.focused?lightning():'');
            }).join('');
        }
        const chosen=!page||page==='toc'||page==='marks'?page:'reading';
        const slot=[sig,chosen,layout.visibleWidth,layout.screenWidth,layout.screenHeight,layout.paper].join('/');
        if(slot!==placed){placed=slot;reposition()}
        if(highlight===chosen)return;
        highlight=chosen;
        for(const b of dock.querySelectorAll('button')){
            const id=b.dataset.jt;
            b.setAttribute('aria-pressed',String(id===chosen||id==='focus'&&v.focused||id==='auto'&&v.running));
        }
    }
    return {render,dispose(){cancelAnimationFrame(placement);restore();expand.remove();dock.remove();footer.remove()}};
}
