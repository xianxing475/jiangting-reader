/* 江汀阅读设置 · SillyTavern 1.18
 * 通过原生主题选择器切换。浏览器只记排版值和用户主动选择的字体。
 * 安装时将缺少的内置主题保存到当前酒馆账号。不读取消息内容，不调用模型。
 */
const DAY = '江汀 · 晴川';
const NIGHT = '江汀 · 夜渡';
const KEY = 'jiangting.reader.v1';
const bundledThemes = [[DAY, 'day'], [NIGHT, 'night']];

// The server loads its theme list at page startup. Save only missing entries,
// leaving the selected theme, unsaved CSS and existing presets untouched.
let setup;
async function provisionThemes() {
    const ctx = SillyTavern.getContext();
    const selector = document.getElementById('themes');
    if (!selector?.options.length) return;
    const has = name => Array.from(selector.options).some(option => option.value === name);
    let added = false;
    try {
        for (const [name, file] of bundledThemes) {
            if (has(name)) continue;
            const response = await fetch(new URL(`./themes/${file}.json`, import.meta.url));
            if (!response.ok) throw new Error(`读取主题失败 (${response.status})`);
            const theme = await response.json();
            if (theme.name !== name || !theme.custom_css || /@import/i.test(theme.custom_css)) {
                throw new Error('内置主题格式错误');
            }
            if (has(name)) continue;
            const saved = await fetch('/api/themes/save', {
                method: 'POST',
                headers: ctx.getRequestHeaders(),
                body: JSON.stringify(theme),
            });
            if (!saved.ok) throw new Error(`保存主题失败 (${saved.status})`);
            added = true;
        }
        ctx.extensionSettings.jiangtingReaderThemesInstalled = true;
        ctx.saveSettingsDebounced();
        if (added) globalThis.toastr?.success('刷新页面后，在「用户设置 → UI 主题」选择晴川或夜渡。', '江汀主题已安装', {timeOut: 12000});
    } catch (error) {
        console.error('[江汀] 安装主题失败', error);
        globalThis.toastr?.error('请刷新页面重试，也可从扩展的 themes 文件夹手动导入。', '江汀主题未安装完整');
    }
}

export function install() {
    return setup ??= provisionThemes();
}
const limits = { size:[14,32,.5], line:[1.4,2.6,.05], gap:[0,2,.05], width:[560,1240,10], margin:[10,56,1] };
const fonts = ['song','sans','kai','local'];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const byId = id => document.getElementById(id);
const icon = (paths, size=20) => '<svg aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
const book = icon('<path d="M3 4.5c3-1 6-.6 9 1.4 3-2 6-2.4 9-1.4v14c-3-1-6-.6-9 1.4-3-2-6-2.4-9-1.4zM12 6v14M6 9h3M7.5 9v5M15 9h3M15 12h3"/>',22);
const cross = icon('<path d="m6 6 12 12M18 6 6 18"/>');
const reset = icon('<path d="M3 4v6h6m-5.7-.8A9 9 0 1 1 4 17"/>',16);
const down = icon('<path d="m6 9 6 6 6-6"/>',15);
const upload = icon('<path d="M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6"/>',16);
const minus = icon('<path d="M5 12h14"/>',18);
const plus = icon('<path d="M5 12h14m-7-7v14"/>',18);
const check = icon('<path d="m5 12 4 4 10-10" stroke-width="2.6"/>',14);
function scene(dark) {
    return `<svg aria-hidden="true" viewBox="0 0 154 68" preserveAspectRatio="none" class="jtr-scene">
        <path d="M0 40 18 38 32 44 59 37 69 40 89 27 109 37 123 29 139 38 154 25V68H0Z" fill="${dark?'#425b69':'#d9cbaa'}"/>
        <path d="M0 53 27 49 48 52 68 45 76 47 98 35 123 46 142 34 154 37V68H0Z" fill="${dark?'#304756':'#adb3a0'}"/>
        <path d="M0 57 31 55 55 57 81 51 90 53 121 42 130 46 154 35V68H0Z" fill="${dark?'#192b39':'#758b80'}"/>
        <path d="M0 56H154V68H0Z" fill="${dark?'#38505c':'#e0d4b6'}"/>
        <path d="M83 60h49m-34 3h15m-6-5h12" stroke="${dark?'#f7d394':'#fff7e0'}" opacity=".72"/>
        <path d="M109 57q2-5 5-4h5q3 0 4 4l6-.8-4 2h-16l-4-2Z" fill="${dark?'#101e27':'#425449'}"/>
    </svg>`;
}
function slider(key,label){
    const [min,max,step] = limits[key];
    const input = `<input type="range" data-range="${key}" id="jtr-${key}" min="${min}" max="${max}" step="${step}">`;
    const control=key==='size' ? `<button type="button" data-step="-1" aria-label="减小字号">${minus}</button>${input}<button type="button" data-step="1" aria-label="增大字号">${plus}</button>` : input;
    return `<div class="jtr-row" data-row="${key}"><label for="jtr-${key}">${label}</label><div class="jtr-track">${control}</div><output for="jtr-${key}" aria-live="off"></output></div>`;
}
const template = `
<header>
 <h2 id="jtr-title"><span aria-hidden="true"></span>阅读设置</h2>
 <button type="button" data-action="reset" title="仅恢复本设备的阅读排版">${reset}重置排版</button>
 <button type="button" data-action="close" aria-label="关闭阅读设置">${cross}</button>
</header>
<div class="jtr-content">
 <div class="jtr-caption"><h3>主题</h3><label class="jtr-other">全部主题${down}<select id="jtr-themes" aria-label="全部酒馆主题"></select></label></div>
 <div class="jtr-choices" role="group" aria-label="江汀主题">
  <button type="button" data-theme="day">${scene(false)}<span>晴川</span><i>${check}</i></button>
  <button type="button" data-theme="night">${scene(true)}<span>夜渡</span><i>${check}</i></button>
 </div>
 <div class="jtr-caption"><h3>正文字体</h3><button type="button" data-action="upload">${upload}导入字体</button></div>
 <input type="file" id="jtr-file" accept=".ttf,.otf,.woff,.woff2" hidden>
 <div class="jtr-fonts" role="group" aria-label="正文字体">
  <button type="button" data-font="song">宋体</button>
  <button type="button" data-font="sans">黑体</button>
  <button type="button" data-font="kai">楷体</button>
  <button type="button" data-font="local">本地</button>
 </div>
 <div class="jtr-local" hidden><span></span><button type="button" data-action="forget" title="从此浏览器移除已导入字体">移除</button></div>
 <div class="jtr-status" role="status" hidden></div>
 <div class="jtr-ranges">
 ${slider('size','字号')}${slider('line','行距')}${slider('gap','段距')}${slider('width','页宽')}${slider('margin','页边')}
 </div>
 <div class="jtr-indent"><span id="jtr-indent-label">首行缩进两字</span><button type="button" role="switch" aria-labelledby="jtr-indent-label" id="jtr-indent"><span></span></button></div>
</div>
<footer><span id="jtr-info">排版仅记在此浏览器</span><button type="button" data-action="done">完成</button></footer>`;

// One optional font per browser. Store the file separately from the tiny layout preferences.
function fontFile(op, value) {
    return new Promise((resolve,reject)=>{
        const open = indexedDB.open(KEY,1);
        open.onupgradeneeded=()=>open.result.createObjectStore('font');
        open.onerror=()=>reject(open.error);
        open.onblocked=()=>reject(new Error('storage busy'));
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('font',op==='get'?'readonly':'readwrite');
            const store=tx.objectStore('font');
            const task=op==='put'?store.put(value,'current'):op==='get'?store.get('current'):store.delete('current');
            tx.oncomplete=()=>{db.close();resolve(task.result)};
            tx.onabort=()=>{db.close();reject(tx.error)};
        };
    });
}
async function loadFace(file) {
    const face = new FontFace('JiangtingLocal',await file.arrayBuffer());
    return await face.load();
}
function readPrefs(slot){
    const safe={};
    try {
        const raw=JSON.parse(localStorage.getItem(KEY+'.'+slot))||{};
        for(const [key,[lo,hi]] of Object.entries(limits)){
            if(Number.isFinite(raw[key]))safe[key]=clamp(raw[key],lo,hi);
        }
        if(fonts.includes(raw.font))safe.font=raw.font;
        if(typeof raw.indent==='boolean')safe.indent=raw.indent;
        return safe;
    }catch{return safe}
}
let cleanup;
export function deactivate() {
    cleanup?.();
    cleanup=null;
}
export function activate() {
    if(cleanup)return;
    const holder=byId('top-settings-holder'), themes=byId('themes'), chat=byId('chat');
    if(!holder||!themes||!chat)return;

    const abort=new AbortController();
    const listen=(node,event,handle,options={})=>node.addEventListener(event,handle,{...options,signal:abort.signal});
    const body=document.body;
    const narrow=matchMedia('(max-width: 1000px)');
    const prefs={desk:readPrefs('desk'),small:readPrefs('small')};
    const slot=()=>narrow.matches?'small':'desk';
    const options=()=>prefs[slot()];
    const launch=document.createElement('button');
    launch.id='jt-reader-launch';
    launch.type='button';
    launch.title='阅读设置';
    launch.setAttribute('aria-label','阅读设置');
    launch.setAttribute('aria-controls','jt-reader-panel');
    launch.setAttribute('aria-expanded','false');
    launch.innerHTML=book+'<span>阅读</span><b>Aa</b>';
    const panel=document.createElement('aside');
    panel.id='jt-reader-panel';
    panel.setAttribute('aria-labelledby','jtr-title');
    panel.hidden=true;
    panel.innerHTML=template;
    const find=sel=>panel.querySelector(sel);
    const all=sel=>[...panel.querySelectorAll(sel)];
    const picker=find('#jtr-file'), list=find('#jtr-themes');
    const info=find('#jtr-info'), status=find('.jtr-status');
    const caption=find('.jtr-local');
    const probe=document.createElement('i');
    probe.setAttribute('aria-hidden','true');
    probe.className='jtr-probe';
    panel.append(probe);
    let active=false,open=false,face=null,fontName='',version=0,loadStarted=false;
    let canPersist=true, fontStored=true, widthCapped=false;
    let frame=0, queued=false;
    const layoutVars=['--jtr-width','--jtr-margin','--jtr-indent','--jtr-size','--jtr-gap','--jtr-line'];

    function note(message=''){
        status.textContent=message;
        status.hidden=!message;
    }
    function save(key=slot()){
        try{
            const name=KEY+'.'+key;
            if(Object.keys(prefs[key]).length)localStorage.setItem(name,JSON.stringify(prefs[key]));
            else localStorage.removeItem(name);
            canPersist=true;
        }catch{canPersist=false}
        if(active)syncFooter();
    }
    function syncFooter(){
        info.textContent=!canPersist?'排版仅本次有效':!fontStored&&face?'本地字体仅本次有效':widthCapped?'收起后显示完整页宽':'排版仅记在此浏览器';
    }
    function setVar(name,value){
        if(value==null)body.style.removeProperty(name);
        else body.style.setProperty(name,String(value));
    }

    // Keep the same paragraph in view when changing the typesetting. Never read its text.
    function reflow(work){
        if(!active||!chat.isConnected||chat.clientHeight===0){work();return}
        const nearEnd=chat.scrollHeight>chat.clientHeight+3 && chat.scrollHeight-chat.scrollTop-chat.clientHeight<=5;
        let node=null,top=0;
        if(!nearEnd&&chat.scrollTop>3){
            const rect=chat.getBoundingClientRect();
            const hit=document.elementFromPoint(rect.left+rect.width*.4,rect.top+Math.min(55,rect.height*.15));
            node=hit?.closest('#chat > .mes .mes_text > p,#chat > .mes .mes_text > h2,#chat > .mes');
            if(node)top=node.getBoundingClientRect().top;
        }
        work();
        if(nearEnd)chat.scrollTop=chat.scrollHeight;
        else if(node?.isConnected)chat.scrollTop+=node.getBoundingClientRect().top-top;
    }

    function apply(){
        if(!active)return;
        const p=options();
        body.dataset.jtrFont=(p.font==='local'&&!face)?'song':p.font||'song';
        setVar('--jtr-size',p.size!=null?p.size+'px':null);
        setVar('--jtr-line',p.line);
        setVar('--jtr-gap',p.gap!=null?p.gap+'em':null);
        const useMargin=narrow.matches||body.classList.contains('movingUI');
        setVar('--jtr-margin',useMargin&&p.margin!=null?Math.min(p.margin,innerWidth<420?36:56)+'px':null);
        setVar('--jtr-width',!useMargin&&p.width!=null?p.width+'px':null);
        setVar('--jtr-indent',p.indent==null?null:p.indent?'2em':'0em');
        body.classList.toggle('jtr-size',p.size!=null);
        body.classList.toggle('jtr-gap',p.gap!=null);
        body.classList.toggle('jtr-indent-set',p.indent!=null);
        body.classList.toggle('jtr-margin',useMargin&&p.margin!=null);
        body.classList.toggle('jtr-leading',p.line!=null);
        if(open)render();
    }
    function refreshThemes(){
        const live=themes.value;
        list.replaceChildren(...Array.from(themes.options,o=>{
            const copy=new Option(o.label,o.value,false,o.value===live);
            copy.disabled=o.disabled||!o.value;
            return copy;
        }));
        list.value=live;
        for(const btn of all('[data-theme]')){
            const target=btn.dataset.theme==='day'?DAY:NIGHT;
            btn.disabled=![...list.options].some(o=>o.value===target&&!o.disabled);
            btn.title=btn.disabled?'请在用户设置里导入 '+target:target;
            btn.setAttribute('aria-pressed',String(target===live));
        }
    }
    function render(){
        const p=options(),css=getComputedStyle(document.documentElement);
        const get=(name,fallback)=>{
            const value=parseFloat(css.getPropertyValue(name));
            return Number.isFinite(value)?value:fallback;
        };
        const base=getComputedStyle(probe);
        const baseWidth=parseFloat(base.width)||Math.min(innerWidth*.6,1080);
        const def={size:Math.round(parseFloat(base.fontSize)*10)/10,line:get('--jt-leading',1.94),gap:get('--jt-gap',.86),width:Math.round(baseWidth),margin:Math.round(parseFloat(base.paddingLeft))};
        const compact=narrow.matches;
        const widthMax=Math.min(1240,innerWidth-216);
        const useMargin=compact||body.classList.contains('movingUI');
        find('[data-row="width"]').hidden=useMargin;
        find('[data-row="margin"]').hidden=!useMargin;
        find('#jtr-margin').max=innerWidth<420?'36':'56';
        find('#jtr-width').max=String(Math.max(560,Math.floor(widthMax/10)*10));
        widthCapped=!useMargin&&Math.min(p.width??def.width,widthMax)>byId('sheld').getBoundingClientRect().width+1;
        for(const input of all('[data-range]')){
            const key=input.dataset.range;
            const value=clamp(p[key]??def[key],+input.min,+input.max);
            input.value=String(value);
            input.style.setProperty('--progress',(value-input.min)/(input.max-input.min)*100+'%');
            const unit=key==='line'?' 倍':key==='gap'?' 字':' px';
            const formatted=Number(value.toFixed(2))+unit;
            input.setAttribute('aria-valuetext',formatted);
            input.closest('.jtr-row').querySelector('output').value=formatted;
        }
        const size=p.size??def.size;
        find('[data-step="-1"]').disabled=size<=limits.size[0];
        find('[data-step="1"]').disabled=size>=limits.size[1];
        const indent=p.indent??(get('--jt-indent',0)>0);
        find('#jtr-indent').setAttribute('aria-checked',String(indent));
        for(const b of all('[data-font]')) b.setAttribute('aria-pressed',String(b.dataset.font===body.dataset.jtrFont));
        caption.hidden=!fontName;
        find('.jtr-local span').textContent=fontName;
        find('.jtr-local span').title=fontName;
        syncFooter();
    }
    function update(key,value){
        options()[key]=value;
        reflow(apply);
        save();
    }
    function close(focus=false){
        if(!open)return;
        open=false;
        reflow(()=>{
            body.classList.remove('jtr-open');
            panel.hidden=true;
            launch.setAttribute('aria-expanded','false');
        });
        note();
        if(focus&&launch.isConnected)launch.focus({preventScroll:true});
    }
    function show(){
        if(!active||open)return;
        for(const d of holder.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen)')){
            d.parentElement.querySelector(':scope > .drawer-toggle')?.click();
        }
        reflow(()=>{
            open=true;
            panel.hidden=false;
            launch.setAttribute('aria-expanded','true');
            body.classList.add('jtr-open');
            refreshThemes();
            render();
        });
        find('.jtr-content').scrollTop=0;
        find('[data-action=close]').focus({preventScroll:true});
    }

    function switchTheme(name){
        if(!active||!name||themes.value===name||![...themes.options].some(o=>o.value===name&&!o.disabled))return;
        reflow(()=>{
            themes.value=name;
            themes.dispatchEvent(new Event('change',{bubbles:true}));
            sync();
        });
    }
    function clear(){
        close();
        active=false;
        launch.remove();panel.remove();
        for(const v of layoutVars)setVar(v,null);
        body.classList.remove('jtr-active','jtr-leading','jtr-open','jtr-size','jtr-gap','jtr-indent-set','jtr-margin');
        delete body.dataset.jtrFont;
    }
    function sync(){
        const css=getComputedStyle(document.documentElement);
        const match=css.getPropertyValue('--jt-page').trim() && css.getPropertyValue('--jt-serif').trim();
        if(!match){if(active)clear();return}
        if(!active){
            active=true;
            holder.append(launch);
            body.append(panel);
            body.classList.add('jtr-active');
            if(!loadStarted){
                loadStarted=true;
                if(Object.values(prefs).some(p=>p.font==='local')||hasStoredFont())restoreFont();
            }
        }
        apply();
        if(open)refreshThemes();
    }
    function schedule(){
        if(queued)return;
        queued=true;
        queueMicrotask(()=>{queued=false;if(!abort.signal.aborted)sync()});
    }

    function hasStoredFont(){try{return localStorage.getItem(KEY+'.hasFont')==='1'}catch{return false}}
    function replaceFont(newFace,name){
        if(face)document.fonts.delete(face);
        face=newFace;
        fontName=name;
        if(face)document.fonts.add(face);
    }
    async function restoreFont(){
        const mine=++version;
        try{
            const file=await fontFile('get');
            if(!file)return;
            const loaded=await loadFace(file);
            if(mine!==version||abort.signal.aborted)return;
            replaceFont(loaded,file.name);
            reflow(apply);
        }catch{if(mine===version)note('本地字体未能载入，可重新选择字体文件。')}
    }
    async function importFont(file){
        if(!file)return;
        if(!/\.(?:ttf|otf|woff2?)$/i.test(file.name)||!file.size||file.size>48*1024*1024){
            note('请选择 48 MB 以内的 TTF、OTF、WOFF 或 WOFF2 字体。');return;
        }
        const mine=++version;
        note('正在载入字体…');
        let loaded;
        try{loaded=await loadFace(file)}
        catch{if(mine===version)note('无法打开这个字体，已保留原来的字体。');return}
        if(mine!==version||abort.signal.aborted||!active)return;
        replaceFont(loaded,file.name);
        note();
        update('font','local');
        try{
            await fontFile('put',file);
            if(mine!==version)return;
            localStorage.setItem(KEY+'.hasFont','1');
            fontStored=true;
        }catch{fontStored=false}
        syncFooter();
    }
    async function forgetFont(){
        version++;
        replaceFont(null,'');
        for(const k of ['small','desk']){
            if(prefs[k].font==='local'){delete prefs[k].font;save(k)}
        }
        reflow(apply);
        note();
        try{localStorage.removeItem(KEY+'.hasFont');await fontFile('delete')}
        catch{note('已切回默认字体，浏览器未能清除字体缓存。')}
    }
    let fontAttempt=0;
    async function chooseFont(name){
        if(!fonts.includes(name))return;
        const attempt=++fontAttempt;
        note();
        if(name==='local'&&!face){picker.click();return}
        update('font',name);
        if(name==='kai'&&typeof FontFace==='function'){
            try{await new FontFace('JiangtingKaiTest','local("KaiTi"),local("楷体"),local("STKaiti"),local("Kaiti SC"),local("DFKai-SB")').load()}
            catch{if(attempt===fontAttempt&&open&&options().font==='kai')note('此设备未识别到楷体，将使用备用字体。也可导入本地楷体。')}
        }
    }

    listen(launch,'click',()=>open?close(true):show());
    listen(list,'change',()=>switchTheme(list.value));
    listen(picker,'change',()=>{const file=picker.files[0];picker.value='';importFont(file)});
    listen(panel,'input',event=>{
        const {dataset,valueAsNumber}=event.target;
        if(dataset.range&&Number.isFinite(valueAsNumber))update(dataset.range,valueAsNumber);
    });
    listen(panel,'click',event=>{
        const b=event.target.closest('button');
        if(!b||b.disabled)return;
        const {theme,font,step,action}=b.dataset;
        if(theme){switchTheme(theme==='day'?DAY:NIGHT);return}
        if(font){chooseFont(font);return}
        if(step){update('size',clamp(Number(find('#jtr-size').value)+Number(step),14,32));return}
        if(b.id==='jtr-indent'){update('indent',b.getAttribute('aria-checked')!=='true');return}
        if(action==='upload')picker.click();
        if(action==='forget')forgetFont();
        if(action==='reset'){
            fontAttempt++;version++;
            prefs[slot()]={};save();reflow(apply);note();
        }
        if(action==='close'||action==='done')close(true);
    });
    listen(document,'click',e=>{
        if(open&&!panel.contains(e.target)&&!launch.contains(e.target))close();
    },{capture:true});
    listen(document,'keydown',e=>{
        if(!open)return;
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true)}
        else if(panel.contains(e.target)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))e.stopPropagation();
    },{capture:true});
    listen(themes,'change',schedule);
    listen(narrow,'change',()=>{if(active){reflow(apply);note()}});
    listen(matchMedia('(max-width: 419px)'),'change',()=>{if(active)reflow(apply)});
    listen(window,'resize',()=>{
        if(!active||!open)return;
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(()=>{if(open)render()});
    });
    const observer=new MutationObserver(schedule);
    let moving=body.classList.contains('movingUI');
    const layoutObserver=new MutationObserver(()=>{
        const next=body.classList.contains('movingUI');
        if(moving!==next){moving=next;if(active)reflow(apply)}
    });
    layoutObserver.observe(body,{attributes:true,attributeFilter:['class']});
    if(byId('custom-style'))observer.observe(byId('custom-style'),{childList:true,characterData:true,subtree:true});
    observer.observe(themes,{childList:true,subtree:true});
    const ctx=globalThis.SillyTavern?.getContext?.();
    const events=ctx?.eventSource;
    const ready=ctx?.eventTypes?.APP_READY;
    const onReady=()=>{
        schedule();
        if (!ctx.extensionSettings.jiangtingReaderThemesInstalled) void install();
    };
    if(events&&ready)events.on(ready,onReady);
    cleanup=()=>{
        abort.abort();observer.disconnect();layoutObserver.disconnect();cancelAnimationFrame(frame);
        if(events&&ready)events.removeListener(ready,onReady);
        version++;fontAttempt++;clear();replaceFont(null,'');
    };
    sync();
}
