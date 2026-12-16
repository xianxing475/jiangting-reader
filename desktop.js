import {make,icon,btn,tool} from './ui.js';
import {defaults} from './state.js';

export function attach({panel,foot,entrance,form,listen,route,view,tap,wake,hide,show}){
    const dock=make('nav','jt2-dock','');
    dock.setAttribute('aria-label','书房工具栏');
    const footer=document.createElement('footer');
    footer.innerHTML='<small id="jt2-hint"></small>'+btn('done','完成','完成','jt2-filled');
    panel.append(footer);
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
    let signature='',highlight='';
    function render(page,layout,p){
        const order=p.order||defaults,v=view();
        const sig=[...order,layout.night,v.running,v.focused,layout.icons].join('.');
        if(sig!==signature){
            signature=sig;highlight=null;
            const group=k=>['shelf','toc','marks'].includes(k)?1:k==='bar'?3:2;
            dock.innerHTML=order.map((k,i)=>{
                const badge=k==='night'&&layout.night?'day':k==='focus'&&v.focused?'exit':k==='auto'&&v.running?'pause':k;
                return (i&&group(order[i-1])!==group(k)?'<i aria-hidden="true"></i>':'')+tool(k,badge);
            }).join('');
        }
        const chosen=!page||page==='toc'||page==='marks'?page:'reading';
        if(highlight===chosen)return;
        highlight=chosen;
        for(const b of dock.querySelectorAll('button')){
            const id=b.dataset.jt;
            b.setAttribute('aria-pressed',String(id===chosen||id==='focus'&&v.focused||id==='auto'&&v.running));
        }
    }
    return {render,dispose(){dock.remove();footer.remove()}};
}
