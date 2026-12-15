import {rates} from './presets.js';
import {byId,defaults,tools,ctx,clamp,generating} from './state.js';
import {make,node,tool,icon,btn,text} from './ui.js';

const floorOf=el=>Number(el.getAttribute('mesid'));
const avoid='button,input,textarea,select,details,summary,a,video,audio,iframe,pre,code,canvas,[contenteditable],.interactable,.mes_buttons,.swipe_right,.swipe_left';
export function createSurface({prefs,listen,enabled,route,notify,update}){
    const body=document.body,chat=byId('chat'),form=byId('form_sheld'),area=byId('send_textarea');
    const dock=make('nav','jt2-dock','');
    dock.setAttribute('aria-label','江汀书房');
    const entrance=make('button','jt2-return',icon('reading',21)+'<span>书房</span><b>Aa</b>');
    entrance.type='button';entrance.dataset.jt='return';entrance.title='江汀书房';
    entrance.setAttribute('aria-label','打开江汀书房');
    const foot=make('nav','jt2-foot',
        '<div class="jt2-under"><i></i></div>'+
        btn('focus','退出沉浸',icon('exit',16)+'<span>退出</span>','jt2-out')+
        btn('toc','查看目录',icon('toc',15)+'<span></span>','jt2-caption')+
        btn('resume','继续上次阅读',icon('pin',16)+'<span>接续</span>','jt2-continue')+
        btn('review','回看上一轮',icon('review',16)+'<span>回看</span>','jt2-review')+
        btn('compare','对照回复版本',icon('compare',16)+'<span>对照</span>','jt2-compare')+
        btn('reading','阅读设置',icon('reading',17)+'<span>阅读</span>','jt2-mreading')+
        btn('focus','沉浸阅读',icon('focus',16)+'<span>沉浸</span>','jt2-mfocus')+
        '<div class="jt2-pace" role="group" aria-label="调节滚读速度">'+
        btn('slower','减慢滚读',icon('minus',16))+btn('gears','选择滚读速度','<span></span><output></output>'+icon('up',13),'jt2-rate','aria-expanded="false"')+btn('faster','加快滚读',icon('plus',16))+'</div>'+
        '<div class="jt2-gears" hidden>'+rates.map(([k,v])=>btn('gear-'+k,v,v)).join('')+btn('gears','收起调速',icon('check',16))+'</div>'+
        btn('auto','滚读',icon('auto',17),'jt2-roll')+
        btn('add-mark','添加书签',icon('bookmark',17),'jt2-quick')+
        btn('bottom','跳到最新消息','<span>0%</span>'+icon('bottom',15)+'<b>最新</b>','jt2-pct')+
        btn('hub','书房功能',icon('hub',18)+'<span>更多</span>','jt2-morebar')+
        btn('write','展开或收起输入区',icon('write',18)+'<span>书写</span>','jt2-write'));
    foot.setAttribute('aria-label','阅读进度与快捷操作');
    const fold=make('button','jt2-fold',icon('up',15)+'<span></span>');fold.type='button';fold.dataset.jt='fold';
    // Keep the shortcut away from both the story and the stop button.
    const latest=make('button','jt2-latest',icon('bottom',16)+'<span>最新</span>');
    latest.type='button';latest.dataset.jt='bottom';latest.title='跳到最新消息';
    latest.setAttribute('aria-label',latest.title);
    const info=make('div','jt2-toast','');info.setAttribute('role','status');info.hidden=true;
    const loadLine=make('div','jt2-generating','<i></i>');loadLine.setAttribute('aria-hidden','true');
    const returns=()=>[dock,foot,entrance,fold,latest,loadLine,info];
    const badge=(k,night,auto)=>k==='night'&&night?'day':k==='focus'&&focused?'exit':k==='auto'&&auto?'pause':k;
    let focused=false,peek=false,native=false,desktop=false,running=false,available=false,
        generation=false,activePage='',lastTools='',lastFoot='',titlesList=[],lastAuto=null;
    let hoverTimer,toastTimer,refreshJob=0,down=null;
    let formObserver,chatObserver,generationObserver;
    const picker=foot.querySelector('.jt2-gears'),speedBtn=foot.querySelector('.jt2-rate');
    function showSpeeds(value){
        picker.hidden=!value;foot.classList.toggle('jt2-tuning',value);
        speedBtn.setAttribute('aria-expanded',String(value));
    }
    const onTap=e=>{
        const b=e.target.closest('[data-jt]');
        if(!b||b.disabled||!enabled())return;
        e.stopPropagation();
        const id=b.dataset.jt;
        if(id==='gears'){
            showSpeeds(picker.hidden);
            if(e.detail===0)(picker.hidden?speedBtn:picker.querySelector('button')).focus({preventScroll:true});
            return;
        }
        if(id.startsWith('gear-')){
            showSpeeds(false);route('rate',id.slice(5));
            if(e.detail===0)speedBtn.focus({preventScroll:true});
            return;
        }
        route(id);
    };
    for(const el of [dock,foot,fold,latest])listen(el,'click',onTap);
    // A swipe-dismiss can suppress the following synthetic click on mobile.
    // Limit the fallback to a short, stationary tap on the Aa entry itself.
    let aaDown=null,aaTimer=0,suppressAa=0;
    listen(entrance,'pointerdown',e=>{
        clearTimeout(aaTimer);suppressAa=0;
        aaDown=e.pointerType==='touch'&&e.isPrimary&&!desktop?
            {id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()}:null;
    });
    listen(entrance,'pointercancel',()=>{aaDown=null});
    listen(entrance,'pointerup',e=>{
        const start=aaDown;aaDown=null;
        if(!start||start.id!==e.pointerId||performance.now()-start.time>500||
            Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)return;
        const previous=activePage;
        aaTimer=setTimeout(()=>{
            if(!enabled()||desktop||activePage!==previous||!entrance.isConnected||document.querySelector('dialog[open]'))return;
            suppressAa=performance.now()+380;route('reading');
        },85);
    });
    listen(entrance,'click',e=>{
        clearTimeout(aaTimer);
        if(e.detail&&performance.now()<suppressAa){e.stopPropagation();return}
        onTap(e);
    });
    listen(foot,'keydown',e=>{
        if(e.key==='Escape'&&!picker.hidden){
            e.preventDefault();e.stopPropagation();showSpeeds(false);speedBtn.focus({preventScroll:true});
        }
    });
    function message(str){
        if(!enabled())return;
        clearTimeout(toastTimer);info.textContent=str;info.hidden=false;
        toastTimer=setTimeout(()=>info.hidden=true,2700);
    }
    function toolsView(page,layout){
        const p=prefs.get(),order=p.order||defaults;
        const chosen=['plans','art','rp','options','profiles','tools'].includes(page)?'reading':page;
        const signature=[order.join(','),layout.night,running,focused].join('.');
        if(lastTools!==signature){
            lastTools=signature;
            const group=k=>['shelf','toc','marks'].includes(k)?1:['reading','night','focus','auto'].includes(k)?2:3;
            dock.innerHTML=order.map((k,i)=>{
                const gap=i&&group(order[i-1])!==group(k);
                return (gap?'<i aria-hidden="true"></i>':'')+tool(k,badge(k,layout.night,running));
            }).join('');
        }
        for(const b of dock.querySelectorAll('[data-jt]')){
            const id=b.dataset.jt;
            const active=id===chosen||id==='focus'&&focused||id==='auto'&&running;
            b.setAttribute('aria-pressed',String(active));
        }
        const mobile=byId('jt2-mobile-grid');
        if(page==='hub'&&mobile&&mobile.dataset.signature!==signature){
            mobile.dataset.signature=signature;
            const all=[...new Set(['review','compare','auto','top','bottom','focus','night','shelf','bar',...tools])].filter(k=>!['reading','toc','marks','hub'].includes(k));
            mobile.innerHTML=all.map(k=>tool(k,badge(k,layout.night,running))).join('');
        }
        entrance.setAttribute('aria-expanded',String(Boolean(page)));
        entrance.dataset.jt=desktop?'return':'reading';
        entrance.title=desktop?'返回书房工具':'打开阅读设置';
        entrance.setAttribute('aria-label',entrance.title);
    }
    function chapters(rows){titlesList=rows.filter(r=>r.at>=0);lastFoot=''}
    function paint(s,layout){
        if(!enabled())return;
        const p=prefs.get();
        if(running!==s.auto){running=s.auto;toolsView(activePage,layout)}
        const rollMode=s.auto?'running':s.paused&&!s.position.end?'paused':'idle';
        if(lastAuto!==rollMode){
            const roll=foot.querySelector('.jt2-roll');lastAuto=rollMode;
            foot.classList.toggle('jt2-paused',rollMode==='paused');
            if(!s.auto)showSpeeds(false);
            roll.innerHTML=icon(s.auto?'pause':'auto',17)+'<b>'+(s.auto?'暂停':'继续')+'</b>';
            roll.title=s.auto?'暂停滚读':s.paused?'继续滚读':'开始滚读';roll.setAttribute('aria-label',roll.title);
            roll.setAttribute('aria-pressed',String(s.auto));
        }
        available=s.available;
        const last=ctx().chat.at(-1),compare=foot.querySelector('.jt2-compare');
        const canCompare=Boolean(s.available&&last&&!last.is_user&&!last.is_system&&last.swipes?.length>1);
        if(compare.hidden===canCompare)compare.hidden=!canCompare;
        foot.classList.toggle('is-rolling',s.auto);
        if(s.auto){
            const output=foot.querySelector('.jt2-pace output');
            if(output.textContent!==String(layout.speed)||speedBtn.dataset.rate!==p.pace){
                speedBtn.dataset.rate=p.pace;
                const title=rates.find(r=>r[0]===p.pace)?.[1]||'手动';
                text('span',title,speedBtn);
                speedBtn.setAttribute('aria-label',title+'，每秒 '+layout.speed+' 像素，选择滚读档位');
                for(const b of picker.querySelectorAll('[data-jt^=gear-]'))b.setAttribute('aria-pressed',String(b.dataset.jt==='gear-'+p.pace));
                output.textContent=String(layout.speed);output.title='每秒 '+layout.speed+' 像素';
                foot.querySelector('[data-jt=slower]').disabled=layout.speed<=6;
                foot.querySelector('[data-jt=faster]').disabled=layout.speed>=84;
            }
        }
        const hidden=!(focused||s.available&&(p.readout||s.restore||s.auto));
        if(foot.hidden!==hidden)foot.hidden=hidden;
        chat.parentElement.classList.toggle('jt2-has-foot',!hidden);
        const resume=foot.querySelector('.jt2-continue');
        if(resume.hidden===Boolean(s.restore))resume.hidden=!s.restore;
        const percent=Math.round(s.position.ratio*100);
        const track='scaleX('+s.position.ratio.toFixed(4)+')';
        const line=foot.querySelector('.jt2-under i');
        if(line.style.transform!==track)line.style.transform=track;
        text('.jt2-pct span',percent+'%',foot);
        const key=[s.position.id,s.count,s.busy,s.available].join(',');
        if(lastFoot===key)return;
        lastFoot=key;
        const id=s.position.id;
        let start=0,end=titlesList.length;
        while(start<end){
            const mid=(start+end)>>1;
            if(titlesList[mid].at<=id)start=mid+1;else end=mid;
        }
        const title=titlesList[start-1]?.title||'';
        const desc=s.busy?'正在定位…':s.available?title||'第 '+id+' 层 · 共 '+s.count+' 层':'目录';
        text('.jt2-caption span',desc,foot);
        foot.querySelector('.jt2-caption').title='查看目录 · '+desc;
        for(const b of foot.querySelectorAll('.jt2-quick,.jt2-roll,.jt2-pct'))b.disabled=!s.available||s.busy;
    }
    function updateExtras(){
        if(!enabled())return;
        const has=!!form.querySelector('#pelican-bar,#qr--bar .qr--button');
        const folded=prefs.get().toolFold;
        if(fold.hidden===has)fold.hidden=!has;
        if(!has)return;
        const note=(folded?'展开':'收起')+'插件栏';
        if(fold.title!==note){
            fold.setAttribute('aria-expanded',String(!folded));fold.title=note;fold.setAttribute('aria-label',note);
            text('span',folded?'展开':'收起',fold);
        }
    }
    // A freshly rendered paragraph can become Chromium's scroll anchor at
    // the tail even with ST auto-scroll off. Exclude just this reply, never
    // rewrite scrollTop or change the user's setting.
    const autoScroll=byId('auto_scroll_chat_to_bottom');
    if(autoScroll)listen(autoScroll,'input',()=>{
        if(enabled()&&generation)chat.classList.toggle('jt2-manual-scroll',!autoScroll.checked);
    });
    function gen(){
        if(!enabled())return;
        const now=Boolean(generating());
        const match=area.style.backgroundImage.match(/linear-gradient\(.+?(\d+(?:\.\d+)?)%/);
        const known=Boolean(match);
        if(known)loadLine.style.setProperty('--generated',clamp(+match[1],0,100)+'%');
        body.classList.toggle('jt2-known',known);
        body.classList.toggle('jt2-working',now||known);
        if(latest.hidden===now)latest.hidden=!now;
        if(now===generation)return;
        generation=now;
        chat.classList.toggle('jt2-manual-scroll',now&&ctx().powerUserSettings?.auto_scroll_chat_to_bottom===false);
        if(now)route('generating');
    }
    // Resolve group members in their native order, including when the oldest messages
    // have not been loaded. Prefer the avatar id so namesakes can be distinguished.
    const actorMap=new Map(),names=new Map();
    let actorGroup;
    function prepareActors(c){
        actorMap.clear();names.clear();actorGroup=c.groupId;
        if(!prefs.get().actors||actorGroup==null||actorGroup==='')return;
        const group=c.groups?.find(g=>String(g.id)===String(c.groupId));
        const aliases=new Map((c.characters||[]).filter(Boolean).map(row=>[row.avatar,row.name]));
        for(const avatar of group?.members||[]){
            const i=actorMap.size;
            actorMap.set(avatar,i);
            const name=aliases.get(avatar);if(name&&!names.has(name))names.set(name,i);
        }
    }
    function actor(el){
        const c=ctx();
        if(actorGroup!==c.groupId)prepareActors(c);
        const name=el.getAttribute('ch_name')||el.querySelector('.name_text')?.textContent||'';
        const avatar=c.chat[floorOf(el)]?.original_avatar;
        let n=actorMap.get(avatar)??names.get(name);
        if(n==null){
            n=actorMap.size;
            actorMap.set(avatar||name,n);names.set(name,n);
        }
        return String(n%6);
    }
    function label(el){
        if(!el.matches('.mes:not(.smallSysMes)[is_system="false"]'))return;
        const p=prefs.get();
        if(el.getAttribute('is_user')==='true'){
            let b=el.querySelector(':scope > .jt2-folded');
            if(!focused||p.player==='show'){
                b?.remove();el.classList.remove('jt2-reveal');return;
            }
            if(!b){
                b=node('button','jt2-ui jt2-folded');b.type='button';
                b.innerHTML='<span></span>'+icon('down',16);
                el.prepend(b);
            }
            const open=el.classList.contains('jt2-reveal');
            b.setAttribute('aria-expanded',String(open));
            text('span',open?'收起我的发言':'我的发言 · #'+floorOf(el),b);
        }else if(p.actors&&ctx().groupId!=null&&ctx().groupId!==''){
            el.dataset.jt2Actor=actor(el);
        }else delete el.dataset.jt2Actor;
    }
    function decorate(){
        if(!enabled())return;
        prepareActors(ctx());
        for(const el of chat.querySelectorAll(':scope > .mes[mesid]'))label(el);
    }
    function reveal(el){
        if(focused&&prefs.get().player!=='show'){el.classList.add('jt2-reveal');label(el)}
    }
    let lastView='';
    function sync(page,layout,s){
        const p=prefs.get();
        activePage=page;desktop=layout.desktop;
        body.classList.toggle('jt2-native',native&&desktop);
        body.classList.toggle('jt2-focus',focused);
        body.classList.toggle('jt2-peek',focused&&peek);
        const changed=[focused,p.player,p.actors,ctx().groupId].join('-');
        if(lastView!==changed){lastView=changed;decorate()}
        if(focused&&!s.available)focus(false);
        toolsView(page,layout);updateExtras();paint(s,layout);
    }
    function nativeBar(value){
        native=value;
        if(enabled())body.classList.toggle('jt2-native',native&&desktop);
    }
    function showForm(value,focusText=false){
        if(!focused)return;
        clearTimeout(hoverTimer);
        peek=value;body.classList.toggle('jt2-peek',value);
        if(!value&&form.contains(document.activeElement))document.activeElement.blur();
        if(value&&focusText)area.focus({preventScroll:true});
    }
    function focus(value){
        if(value&&!available){notify('进入一段聊天后就可以沉浸阅读。');return}
        if(value&&(byId('curEditTextarea')||getComputedStyle(byId('dialogue_del_mes')).display!=='none')){
            notify('请先完成消息编辑或退出删除模式。');return;
        }
        if(value===focused)return;
        if(value){
            nativeBar(false);
            if(form.contains(document.activeElement))document.activeElement.blur();
        }
        clearTimeout(hoverTimer);focused=value;peek=Boolean(value&&area.value);
        for(const el of chat.querySelectorAll('.jt2-reveal'))el.classList.remove('jt2-reveal');
        if(enabled())update();
    }
    function scheduleHide(){
        clearTimeout(hoverTimer);
        if(!focused||!peek||area.value||generation)return;
        hoverTimer=setTimeout(()=>{
            if(!form.matches(':hover,:focus-within')&&!foot.matches(':hover')&&!area.value&&!generation)showForm(false);
        },600);
    }
    listen(form,'pointerenter',()=>clearTimeout(hoverTimer));
    listen(foot,'pointerenter',e=>{
        if(desktop&&focused&&!generation&&e.pointerType==='mouse'&&!peek&&!activePage&&e.clientY>innerHeight-11)showForm(true);
    });
    listen(document,'pointermove',e=>{
        if(!enabled()||!focused||peek||!desktop||e.pointerType!=='mouse'||activePage||generation)return;
        if(e.clientY>innerHeight-7&&foot.contains(e.target))showForm(true);
    },{passive:true});
    listen(foot,'pointerleave',scheduleHide);listen(form,'pointerleave',scheduleHide);
    // Fade controls without changing their geometry. A reading gesture is
    // sufficient, so ordinary scrolling needs no additional per-frame listener.
    let fadeTimer=0;
    function readQuiet(){
        clearTimeout(fadeTimer);
        if(!enabled()||!prefs.get().softRead||generation||activePage||form.contains(document.activeElement))return;
        fadeTimer=setTimeout(()=>{
            if(!enabled()||!prefs.get().softRead||generation||activePage||form.contains(document.activeElement)||chat.scrollHeight<=chat.clientHeight+32)return;
            body.classList.add('jt2-quiet-read');
        },560);
    }
    function wake(){
        clearTimeout(fadeTimer);body.classList.remove('jt2-quiet-read');
    }
    for(const name of ['wheel','touchmove'])listen(chat,name,readQuiet,{passive:true});
    for(const el of [dock,foot,form,entrance]){
        listen(el,'pointerenter',wake,{passive:true});
        listen(el,'focusin',wake);
    }
    listen(document,'pointerdown',e=>{if(enabled()&&!chat.contains(e.target))wake()},{passive:true,capture:true});
    listen(chat,'pointerdown',wake,{passive:true});
    listen(form,'focusout',scheduleHide);
    listen(area,'input',()=>{if(focused&&!peek&&area.value)showForm(true)});
    listen(chat,'pointerdown',e=>{
        if(!focused)return;
        if(peek&&!area.value&&!generation)showForm(false);
        down={x:e.clientX,y:e.clientY,t:performance.now(),scroll:chat.scrollTop};
    },{passive:true});
    listen(chat,'click',e=>{
        if(!enabled()||!focused||e.defaultPrevented)return;
        const b=e.target.closest('.jt2-folded');
        if(b){
            const el=b.closest('#chat>.mes');
            if(el&&b.parentElement===el){e.stopPropagation();el.classList.toggle('jt2-reveal');label(el)}
            return;
        }
        if(!down||desktop||generation||e.target.closest(avoid)||getSelection()?.toString())return;
        const rect=chat.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width;
        if(Math.hypot(down.x-e.clientX,down.y-e.clientY)<9&&Math.abs(down.scroll-chat.scrollTop)<5&&performance.now()-down.t<480&&x>.2&&x<.8){
            if(activePage)route('close');else route('hub');
        }
        down=null;
    });
    function mount(){
        native=prefs.get().dockNative;
        body.append(dock,info);byId('top-settings-holder').append(entrance);chat.after(foot);
        byId('leftSendForm').after(fold,latest);byId('send_form').append(loadLine);
        formObserver=new MutationObserver(()=>{cancelAnimationFrame(refreshJob);refreshJob=requestAnimationFrame(updateExtras)});
        formObserver.observe(byId('send_form'),{childList:true,subtree:true});
        generationObserver=new MutationObserver(gen);
        generationObserver.observe(body,{attributes:true,attributeFilter:['data-generating']});
        for(const el of [area,byId('mes_stop')])generationObserver.observe(el,{attributes:true,attributeFilter:['style','class']});
        chatObserver=new MutationObserver(changes=>{
            if(!focused&&!prefs.get().actors)return;
            for(const entry of changes)for(const el of entry.addedNodes)if(el.nodeType===1)label(el);
        });
        chatObserver.observe(chat,{childList:true});
        gen();
    }
    function clear(){
        aaDown=null;clearTimeout(aaTimer);suppressAa=0;
        wake();
        formObserver?.disconnect();generationObserver?.disconnect();chatObserver?.disconnect();
        clearTimeout(hoverTimer);clearTimeout(toastTimer);cancelAnimationFrame(refreshJob);
        chat.parentElement.classList.remove('jt2-has-foot');
        chat.classList.remove('jt2-manual-scroll');
        for(const e of returns())e.remove();
        for(const e of chat.querySelectorAll(':scope > .mes')){
            delete e.dataset.jt2Actor;e.classList.remove('jt2-reveal','jt2-arrived');
            e.querySelector(':scope > .jt2-folded')?.remove();
        }
        actorMap.clear();names.clear();actorGroup=null;
        showSpeeds(false);lastAuto=null;info.hidden=true;focused=peek=generation=running=available=false;lastView=lastTools=lastFoot=activePage='';
    }
    return {mount,clear,paint,sync,chapters,focus,nativeBar,message,decorate,reveal,gen,showForm,wake,
        get focused(){return focused},get peek(){return peek},get desktop(){return desktop},get native(){return native},get running(){return running}};
}
