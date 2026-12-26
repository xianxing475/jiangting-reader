import {node} from './ui.js';
import {action} from './dialogs.js';
import {daily} from './usage.js';
import {ctx,bookKey,generating} from './state.js';
export const message=(copy='')=>{
    const el=node('p','jt38-status',copy);el.setAttribute('role','status');return el;
};
export function select(label,value,options,change){
    const line=node('label','jt35-choice'),input=node('select');
    input.setAttribute('aria-label',label);
    for(const [id,title] of Object.entries(options))input.add(new Option(title,id));
    input.value=value;
    if(input.selectedIndex<0)input.selectedIndex=0;
    input.onchange=()=>change(input.value);
    line.append(node('span','',label),input);return line;
}
export function check(caption,value,change){
    const line=node('label','jt34-check'),box=node('input');box.type='checkbox';box.checked=value;
    box.onchange=()=>change(box.checked);line.append(box,caption);return line;
}
export function picture(src,alt=''){
    const img=node('img');img.alt=alt;img.decoding='async';img.draggable=false;img.src=src;
    img.addEventListener('error',()=>{img.hidden=true},{once:true});return img;
}
export function requestReview(env,{title,prompt,explain,valid,back,done}){
    const {prefs,journal,pop,studio}=env;
    const state=journal.state().book.intelligence;
    if(!state?.enabled){env.notify('请先在偏好中开启智能模式。');return}
    const book=journal.state().book,id=bookKey(prefs.scope,ctx());
    const live=()=>book===journal.state().book&&id===bookKey(prefs.scope,ctx())&&book.intelligence?.enabled&&valid();
    const usage=daily(state);
    pop.open('stage-request',title,(main,end,dispose)=>{
        let closed=false,busy=false;
        dispose(()=>{closed=true});
        const info=message(),review=node('details','jt38-source');
        review.append(node('summary','','查看完整请求 · '+prompt.length+' 字符'),node('pre','',prompt));
        main.append(node('p','jt2-muted',explain),review,node('small','jt2-muted','使用酒馆当前连接，额外请求一次。今日已请求 '+usage.today+' 次'+(usage.dailyLimit?'，上限 '+usage.dailyLimit+' 次。':'。')),info);
        const cancel=action('返回',()=>{if(!busy)back()});
        const send=action('确认发送一次',async()=>{
            if(closed||busy)return;
            if(!live()){info.textContent='原文或选择已变化，请返回。';return}
            if(generating()){info.textContent='请等回复结束。';return}
            busy=send.disabled=cancel.disabled=true;
            info.textContent='正在分析。关闭后放弃展示结果，已发出的请求仍可能计费。';
            const reply=await studio.ask(prompt,live);
            if(closed)return;
            busy=cancel.disabled=false;
            if(reply.error){info.textContent=reply.error;return}
            if(!live()){info.textContent='依据已变化，本次不应用。';return}
            try{done(reply.value,info)}catch{info.textContent='无法使用这份结果，已保留原设置。'}
        },'jt2-filled');
        if(usage.full){send.disabled=true;info.textContent='今日已达上限。'}
        end.append(cancel,send);return cancel;
    });
}
