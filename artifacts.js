import {isLive,propActions} from './scene-reading.js';
import {node} from './ui.js';
import {action} from './dialogs.js';
import {plate,props} from './stage-data.js';
import {picture,message} from './stage-dialog.js';

const closing={letter:'收回信纸',phone:'熄屏',news:'折起报纸',decree:'卷起圣旨',identity:'回到正面',diary:'合上日记',tarot:'翻到牌背',photo:'看正面'};
function bookpages(text){
    const pages=[];
    let line='';
    for(const sentence of text.match(/[^。！？\n]+[。！？\n]*|[。！？\n]+/gu)||[text]){
        if(line&&line.length+sentence.length>150){pages.push(line);line=''}
        const chars=Array.from(sentence);
        while(chars.length>180)pages.push(chars.splice(0,160).join(''));
        line+=chars.join('');
    }
    if(line||!pages.length)pages.push(line);
    return pages;
}
function displayText(surface,type,text){
    if(type==='phone'){
        const status=node('div','jt38-phonebar');
        status.append(node('i'),node('span','','消息原文'),node('i'));surface.append(status);
        let last='',side=false;
        for(const line of text.split(/\n+/u)){
            const speaker=line.match(/^([^：:\n]{1,12})[：:]/u)?.[1];
            if(speaker&&last&&speaker!==last)side=!side;
            if(speaker)last=speaker;
            const b=node('p',speaker?'jt38-bubble':'jt38-narration',line);
            b.dataset.side=side?'right':'left';surface.append(b);
        }
    }else if(type==='diary'){
        let n=0;
        const pages=bookpages(text);
        const book=node('div','jt38-leaf'),count=node('small'),controls=node('div','jt38-buttons');
        const prev=action('上一页',()=>{n--;render()}),next=action('下一页',()=>{n++;render()});
        function render(){
            book.textContent=pages[n];count.textContent=(n+1)+' / '+pages.length;
            prev.disabled=n<=0;next.disabled=n+1>=pages.length;
        }
        controls.append(prev,count,next);surface.append(book,controls);render();
    }else if(type==='news'){
        const header=node('div','jt38-mast','报 刊 摘 页');
        surface.append(header,node('div','jt38-columns',text));
    }else{
        if(type==='identity'||type==='tarot')surface.append(node('div','jt38-insignia',type==='tarot'?'✧':'◇'));
        surface.append(node('div','jt38-print',text));
    }
}
export function openArtifact(env,item,back){
    const {type,page,text}=item;
    if(!isLive(page)||!text)return env.notify('原段落已变动，请回到正文重选。');
    env.pop.open('stage-object',props[type],(main,end,dispose)=>{
        const card=node('article','jt38-prop'),face=node('button','jt38-cover'),inside=node('section','jt38-inside');
        card.dataset.type=type;card.dataset.anim=env.quiet()?'off':'on';
        card.style.setProperty('--sheet-image','url("'+plate(type==='decree'?'vellum':'fiber')+'")');
        face.type='button';face.setAttribute('aria-label',propActions[type]);face.append(picture(plate(type),''));
        const foot=node('small','jt2-muted','第 '+page.id+' 层 · 图为道具示意，只收录本页可见原文。');
        const info=message();
        displayText(inside,type,text);
        card.append(face,inside);main.append(foot,card,info);
        let opened=false;
        function toggle(){
            if(!isLive(page)){
                face.hidden=inside.hidden=true;trigger.disabled=true;info.textContent='原文已变化，请关闭后重新选择。';return;
            }
            opened=!opened;paint();
        }
        const trigger=action(propActions[type],toggle,'jt2-filled');
        function paint(){
            card.dataset.open=String(opened);
            face.hidden=opened;inside.hidden=!opened;
            trigger.textContent=opened?closing[type]:propActions[type];
            trigger.setAttribute('aria-expanded',String(opened));
            main.scrollTop=0;
        }
        face.addEventListener('click',()=>{toggle();trigger.focus({preventScroll:true})});
        const original=action('原文',()=>{
            if(isLive(page))env.recall.visit(page.id,{...env.journal.selectedAt(page.el,item.part.p),verify:()=>isLive(page)});
        });
        dispose(()=>{inside.replaceChildren()});
        paint();end.append(action('返回',back),original,trigger);return trigger;
    });
}
