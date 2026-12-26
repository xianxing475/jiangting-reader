import {viewFor} from './views.js';
import {read,write} from './host.js';
import {node} from './ui.js';
import {action} from './dialogs.js';

// Traverse layout wrappers, never message contents or the host's action surfaces.
const protectedArea=[
    '#chat>.mes','.mes_text','#top-settings-holder','#top-bar','#bg1','#bg2','#bg_custom','#bg_tabs',
    '#WorldInfo','#character_popup','#toast-container','.toast','.drawer-content','.popup','dialog',
    '[role=dialog]','[role=alert]','[role=alertdialog]','[role=status]','[aria-modal=true]',
    '[role=listbox]','[role=menu]','[aria-live=assertive]','.ui-autocomplete','.select2-container',
    '#send_textarea','#send_but','#mes_stop','#leftSendForm','#rightSendForm','#qr--bar','#options',
    '#file_form','#dialogue_del_mes','#expression-wrapper','#visual-novel-wrapper','#zoomed_avatar',
    '#extensions_settings','#extensions_settings2','.jt2-ui','#jt32-tools','[id^=jt2-]','[id^=jt3-]',
    '[id^=jt33-]','[id^=jt36-]','[id^=jt38-]','[id^=jt39-]','script','style','link','template','select','textarea','input'
].join(',');
const wrappers='#sheld,#chat,#form_sheld,#send_form,#nonQRFormItems,#movingDivs';
const critical='dialog[open],[aria-modal=true],[role=alertdialog],[role=dialog],[role=alert],[role=listbox],[role=status],.toast,#toast-container,#sheld,#chat,#send_form,#send_textarea,#mes_stop,.jt2-ui,textarea,[contenteditable=true],input:not([type=hidden])';
const hint=/(?:float|widget|launcher|dock|dragg?able|assistive|quick[-_]?menu|bubble|悬浮|浮窗|浮球|(?:^|[-_])fab\b)/i;
const tag=el=>el?.id||[...el?.classList||[]].filter(k=>!/^jt|active|hidden/.test(k)).slice(0,2).join('.');
const marker='data-jt36-muted';
const mutedCSS='[data-jt36-muted]{visibility:hidden!important;opacity:0!important;clip-path:inset(100%)!important;pointer-events:none!important}';
const ids=values=>new Set(Array.isArray(values)?values.filter(v=>typeof v==='string'&&v.length<=180):[]);
const watchOptions={childList:true,subtree:true,attributes:true,
    attributeFilter:['class','id','style','hidden','open','role','aria-modal','aria-hidden','popover','contenteditable','inert']};

function discover(branches=document.body.children){
    const entries=new Map(),roots=new Set();
    function visit(el,inLayer=false){
        if(!(el instanceof HTMLElement)||el.matches(protectedArea))return;
        const css=getComputedStyle(el);
        if(css.display==='none')return;
        if(el.shadowRoot)roots.add(el.shadowRoot);
        const fixed=css.position==='fixed',absolute=css.position==='absolute',sticky=css.position==='sticky';
        let layerChild=false;
        if((fixed||absolute||sticky||inLayer)&&!el.matches(wrappers)){
            const r=el.getBoundingClientRect();
            const area=r.width*r.height,ratio=area/(innerWidth*innerHeight);
            const onscreen=r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;
            layerChild=(fixed||inLayer)&&(!area||ratio>=.8&&css.pointerEvents==='none');
            if(area>0&&onscreen&&ratio<.8&&!el.querySelector(critical)&&!el.shadowRoot?.querySelector(critical)){
                const id=(tag(el)||tag(el.parentElement)||'未命名浮窗').slice(0,180);
                const sign=hint.test(id)||el.draggable||el.matches('.ui-draggable,.drag-grabber');
                const control=el.matches('button,a,[role=button],[tabindex],iframe,[onclick]')||
                    css.cursor==='pointer'||css.cursor==='grab'||css.cursor==='move'||el.querySelector('button,a,[role=button],iframe');
                const edge=Math.min(r.left,r.top,innerWidth-r.right,innerHeight-r.bottom)<64;
                const layer=Number.parseInt(css.zIndex,10);
                // A muted element reports pointer-events:none from our own stylesheet.
                // Rechecking after a drag must not make it reappear on every other scan.
                const auto=(inLayer&&(sign||control)||fixed&&(sign||control||css.pointerEvents!=='none'||el.hasAttribute(marker))||
                    (absolute||sticky)&&(sign||control&&(layer>0||edge||el.closest('#movingDivs'))))&&!(layer<0);
                if(auto||sign||control){
                    entries.set(el,{id,auto:!!auto,rect:r});
                    if(auto)return;
                }
            }
        }
        if(el.shadowRoot){
            for(const child of el.shadowRoot.children)visit(child,layerChild);
        }
        const children=el.id==='chat'?el.querySelectorAll(':scope > :not(.mes)'):el.children;
        for(const child of children)visit(child,layerChild);
    }
    for(const child of branches)visit(child);
    return {entries,roots};
}

export function floatMask({prefs,enabled,pop,listen}){
    const key=prefs.scope+'.floats37',saved=read(key);
    let allow=ids(saved?.allow??read(prefs.scope+'.allow36')),force=ids(saved?.force);
    const marked=new Set(),styles=new Map();
    let active=false,frame=0,timer=0,full=true;
    const dirty=new Set(),observed=new Set();
    // Descend only into the changed plugin's branch. A transform animation
    // on a single mascot must not walk every extension or every chat row.
    const parent=el=>el.parentElement||el.getRootNode()?.host;
    function branch(el){
        if(el instanceof ShadowRoot)el=el.host;
        if(!el||el===document.body)return null;
        while(parent(el)&&parent(el)!==document.body&&!parent(el).matches(wrappers))el=parent(el);
        return el;
    }
    function queueNode(el){
        if(!el?.isConnected||el.closest?.(protectedArea)&&!el.closest?.('[data-jt36-muted]'))return;
        const root=branch(el);
        if(!root||root.matches(wrappers))full=true;
        else dirty.add(root);
        schedule(false);
    }
    const observer=new MutationObserver(changes=>{
        if(full)return;
        for(const {target,type,attributeName,addedNodes,removedNodes} of changes){
            if(target===document.body&&type==='attributes'&&attributeName==='style')continue;
            if(type==='childList'&&(target===document.body||target.matches?.(wrappers))){
                if(removedNodes.length)schedule(false);
                for(const el of addedNodes)if(el.nodeType===1)queueNode(el);
            }else queueNode(target);
            if(full)break;
        }
    });
    function restore(el){
        if(el.getAttribute(marker)==='inert')el.removeAttribute('inert');
        el.removeAttribute(marker);marked.delete(el);
    }
    function clear(){
        active=false;observer.disconnect();full=true;dirty.clear();observed.clear();
        clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=0;
        for(const el of marked)restore(el);
        // A widget can clone its marked DOM and exit immersion before the next scan.
        for(const root of [document,...styles.keys()]){
            for(const el of root.querySelectorAll('[data-jt36-muted]'))restore(el);
        }
        for(const style of styles.values())style.remove();
        styles.clear();
    }
    function scan(){
        frame=0;
        if(!active)return;
        const touched=el=>full||!el.isConnected||dirty.has(branch(el));
        const {entries,roots}=discover(full?undefined:dirty);
        // Rebuild observation only on a coalesced scan, not once per animation mutation.
        observer.disconnect();
        for(const el of marked){
            if(!touched(el)&&!entries.has(el))continue;
            const item=entries.get(el);
            if(!item||allow.has(item.id)||!item.auto&&!force.has(item.id))restore(el);
        }
        for(const root of observed)if(!roots.has(root)&&touched(root.host))observed.delete(root);
        for(const root of roots)observed.add(root);
        for(const [root,style] of styles)if(!observed.has(root)){
            style.remove();styles.delete(root);
        }
        for(const [el,item] of entries){
            if(allow.has(item.id)||!item.auto&&!force.has(item.id)){
                if(el.hasAttribute(marker))restore(el);
                continue;
            }
            const root=el.getRootNode();
            if(root instanceof ShadowRoot&&!styles.get(root)?.isConnected){
                const style=node('style','',mutedCSS);root.append(style);styles.set(root,style);
            }
            if(!el.hasAttribute(marker))el.setAttribute(marker,el.inert?'keep':'inert');
            if(!el.inert)el.inert=true;
            marked.add(el);
        }
        observer.observe(document.body,watchOptions);
        for(const root of observed)observer.observe(root,watchOptions);
        dirty.clear();full=false;
    }
    function schedule(reset=true){
        if(reset)full=true;
        if(!active||timer||frame)return;
        timer=setTimeout(()=>{timer=0;frame=requestAnimationFrame(scan)},90);
    }
    function sync(){
        const next=enabled()&&document.body.matches('.jt2-focus,.jt33-focus,.jt36-mega')&&
            viewFor(prefs.get(),document.body.dataset.jtView||prefs.get().immersion).maskFloat;
        if(active===next)return;
        if(!next){clear();return}
        active=true;scan();
    }
    listen(window,'resize',schedule);
    listen(document,'visibilitychange',schedule);
    listen(document,'transitionend',e=>{if(active)queueNode(e.target)},{capture:true});

    function exceptions(){
        const keep=new Set(allow),hide=new Set(force);
        function list(){
            const {entries}=discover();
            const names=new Set([...keep,...hide]);
            for(const item of entries.values())if(item.auto)names.add(item.id);
            pop.open('exceptions','沉浸浮窗管理',(main,end)=>{
                main.append(node('p','jt2-muted',viewFor(prefs.get()).maskFloat?
                    '三种沉浸模式共用名单。勾选要保留的浮窗，再点保存。漏掉的浮窗可在画面中点选。':
                    '屏蔽开关已关闭。可先调整名单，开启屏蔽后生效。勾选表示保留显示。'));
                const status=node('p','jt2-muted');
                if(!names.size)main.append(node('p','jt2-muted','暂未识别到常驻浮窗。'));
                for(const id of names){
                    const row=node('div','jt37-rule'),label=node('label','jt34-check'),box=node('input');
                    box.type='checkbox';box.checked=keep.has(id);
                    box.onchange=()=>{
                        if(box.checked){keep.add(id);hide.delete(id);row.querySelector('button')?.remove()}
                        else keep.delete(id);
                    };
                    label.append(box,id.slice(0,64));row.append(label);main.append(row);
                    if(hide.has(id))row.append(action('取消指定隐藏',()=>{hide.delete(id);list()}));
                }
                main.append(status);
                end.append(action('点选浮窗',pick),action('保存',()=>{
                    if(!write(key,{allow:[...keep],force:[...hide]})){status.textContent='未能保存浮窗设置。';return}
                    allow=keep;force=hide;schedule();pop.close();
                },'jt2-filled'));
            });
        }
        function pick(){
            const {entries}=discover();
            pop.open('float-pick','点选要隐藏的浮窗',(main,end)=>{
                const status=node('p','jt2-muted','点浮窗上的「＋」，再保存。');
                for(const [el,{id,rect:r}] of entries){
                    if(!el.isConnected||r.bottom<0||r.right<0||r.top>innerHeight||r.left>innerWidth)continue;
                    const pin=action('＋',()=>{
                        keep.delete(id);hide.add(id);list();
                    },'jt37-target');
                    pin.title='指定隐藏 '+id;pin.setAttribute('aria-label',pin.title);
                    pin.style.left=Math.min(innerWidth-38,Math.max(2,r.left+(r.width-36)/2))+'px';
                    pin.style.top=Math.min(innerHeight-42,Math.max(2,r.top+(r.height-36)/2))+'px';
                    main.append(pin);
                }
                if(!main.childElementCount)status.textContent='没有可点选的浮窗，请先打开插件。';
                end.append(status,action('返回',list));
            });
        }
        list();
    }
    return {sync,clear,exceptions};
}
