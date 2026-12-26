import {read,write,byId} from './state.js';
import {icon,node} from './ui.js';
import {originals as looks} from './palettes.js';
import {themeMemory,themeKey} from './theme-memory.js';
import {themeTitle,mirrorThemes} from './theme-names.js';
import {colours,hostColours,palette} from './pigments.js';

const choices=['off','tools','blend'];
const labels={off:'沿用酒馆，暂时关闭书房。可在扩展设置中重新打开此页。',
    tools:'保留原主题与正文。点悬浮书本开启沉浸、滚读、目录或书签。',
    blend:'自动适应原主题的宽度和配色，仅调整正文。点悬浮书本进入阅读设置。'};
const cleanName=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,48):'';
const template='<header><h2 id="jt32-heading">导入与搭配</h2><button type="button" data-b="close" aria-label="关闭主题设置">'+icon('close',18)+'</button></header>'+
    '<main><section><h3>酒馆 UI 主题</h3><div class="jt32-row"><select aria-label="已安装的酒馆主题" data-host></select><button type="button" data-b="switch">切换主题</button></div>'+
    '<div class="jt32-row"><small data-memory></small><button type="button" data-b="inherit">恢复通用</button></div>'+
    '<label>使用外部主题时<select aria-label="使用外部主题时" data-mode><option value="tools">仅阅读工具</option><option value="blend">书房排版</option><option value="off">关闭书房</option></select></label>'+
    '<small data-about></small><label data-layout hidden>排版方式<select data-classic aria-label="排版方式"><option value="fit">适应当前美化</option><option value="classic">完整书页与工具栏</option></select></label><button type="button" data-b="native">'+icon('load',16)+'导入完整 UI 主题</button>'+
    '<small>由酒馆导入并保存原文件中的主题设置。只选可信来源。导入后在上方选中并切换，酒馆会应用其布局与自定义 CSS。</small></section>'+
    '<section><h3>只借用配色</h3><small>从 UI 主题 JSON 提取颜色，忽略 CSS、字体和布局。在本机为书房配色，原主题文件保持不变。</small>'+
    '<div class="jt32-card"><strong></strong><span>窗边一卷书，江上一帆影。</span><em>「随手翻到这一页。」</em><small></small></div>'+
    '<div class="jt32-row jt32-actions"><button type="button" data-b="file">选择配色文件</button><button type="button" data-b="apply">应用配色</button>'+
    '<button type="button" data-b="reset">恢复原配色</button><button type="button" data-b="forget">移除配色</button></div><input type="file" accept=".json,application/json" hidden></section></main>'+
    '<footer role="status" aria-live="polite"></footer>';
export function createBridge(scope,listen,changed,switchHost){
    const key=scope+'.bridge32',stored=read(key,{});
    const state={byTheme:themeMemory(stored?.byTheme),classic:stored?.classic===true,mode:choices.includes(stored?.mode)?stored.mode:'off',name:cleanName(stored?.name),
        data:colours(stored?.data),enabled:stored?.enabled===true,paperHost:cleanName(stored?.paperHost)};
    if(!state.data)state.enabled=false;
    const dialog=node('dialog');dialog.id='jt32-bridge';dialog.setAttribute('aria-labelledby','jt32-heading');
    dialog.innerHTML=template;
    const q=s=>dialog.querySelector(s),mode=q('[data-mode]'),select=q('[data-host]'),file=q('input');
    const msg=text=>{q('footer').textContent=text};
    let pending,ready=palette(state.data),generation=0,expecting=false,lastOptions=[],hostPalette,kind='off';
    const host=()=>cleanName(byId('themes')?.value);
    const current=()=>byId('themes')?.value||'';
    const target=()=>select.value||current();
    const specific=name=>!!name&&(name!==current()||kind!=='native');
    const get=name=>state.byTheme[themeKey(name)];
    const selected=()=>specific(target())&&get(target())||state;
    function remember(name,patch){
        if(!specific(name)){Object.assign(state,patch);return}
        const id=themeKey(name);
        const entry={mode:state.mode,classic:state.classic,paper:state.paperHost===cleanName(name)&&!!state.paperHost,
            ink:state.enabled,...get(name),...patch};
        delete state.byTheme[id];
        state.byTheme[id]=entry;
        if(Object.keys(state.byTheme).length>256)delete state.byTheme[Object.keys(state.byTheme)[0]];
    }
    const useInk=()=>!!ready&&(kind==='native'?state.enabled:get(current())?.ink??state.enabled);
    const usePaper=()=>['fit','blend'].includes(kind)&&(get(current())?.paper??(!!state.paperHost&&state.paperHost===host()));
    function save(text){
        const saved=write(key,state);
        msg(saved?text:'存储空间不足，本次选择只在当前页面生效。');
        changed();
    }
    function preview(){
        const card=q('.jt32-card'),sample=pending?.sample||ready;
        card.hidden=!sample;
        if(sample){
            const title=pending?'待应用':useInk()&&kind!=='off'?'使用中':'已保存';
            q('.jt32-card strong').textContent=title+' · '+themeTitle(pending?.name||state.name||'本机配色');
            q('.jt32-card small').textContent=(sample.dark?'深色':'浅色')+'书页 · 正文对比度 '+sample.ratio+'∶1';
            for(const [k,v] of Object.entries(sample.vars))card.style.setProperty(k,v);
        }
        q('[data-b=apply]').hidden=!sample||(!pending&&useInk());
        const reset=q('[data-b=reset]');
        reset.hidden=!useInk()&&!usePaper();
        reset.textContent=usePaper()?'跟随外部主题':'恢复原配色';
        q('[data-b=forget]').hidden=!ready||!!pending||useInk();
    }
    function refresh(rebuild=false){
        if(!dialog.open&&!rebuild)return;
        const source=byId('themes');
        const options=mirrorThemes(source,select,rebuild?source?.value:select.value);
        const recent=expecting&&options.find(o=>!lastOptions.includes(o.value));
        if(recent){
            select.value=recent.value;expecting=false;
            msg('已加入酒馆主题列表。点击「切换主题」后生效。');
        }
        q('[data-b=switch]').disabled=select.disabled||!select.value||select.selectedOptions[0]?.disabled;
        q('[data-b=switch]').textContent=select.value!==source?.value?'切换主题':kind==='fit'||kind==='tools'?'打开阅读工具':'完成';
        const choice=selected();
        q('[data-memory]').textContent=!specific(target())?'外部主题的通用设置':choice===state?'跟随通用 · 更改后单独记住':'已单独记住所选主题';
        q('[data-b=inherit]').hidden=choice===state;
        q('[data-layout]').hidden=choice.mode!=='blend';
        q('[data-classic]').value=choice.classic?'classic':'fit';
        q('[data-b=native]').disabled=!byId('ui_preset_import_file')&&!byId('ui_preset_import_button');
        mode.value=choice.mode;q('[data-about]').textContent=choice.mode==='blend'&&choice.classic?'启用书房的完整界面，保留原主题配色。':labels[choice.mode];
        preview();
    }
    function open(){
        if(dialog.open)return;
        pending=null;expecting=false;generation++;
        dialog.classList.toggle('jt32-dim',!!hostPalette?.dark);
        document.body.append(dialog);
        refresh(true);
        msg('使用内置主题时，书房的全部功能默认开启。');
        dialog.showModal();
    }
    function close(){
        generation++;
        if(dialog.open)dialog.close();
        dialog.remove();pending=null;expecting=false;
    }
    listen(dialog,'cancel',e=>{e.preventDefault();close()});
    listen(dialog,'close',()=>{if(!dialog.open)close()});
    listen(dialog,'keydown',e=>e.stopPropagation());
    listen(select,'change',()=>{refresh()});
    listen(q('[data-classic]'),'change',e=>{
        remember(target(),{classic:e.target.value==='classic'});save('排版方式已更新。');refresh();
    });
    listen(mode,'change',()=>{
        if(!choices.includes(mode.value))return;
        remember(target(),{mode:mode.value});save('已保存，切换主题后自动使用。');refresh();
    });
    listen(file,'change',async()=>{
        const selected=file.files?.[0];file.value='';if(!selected)return;
        const id=++generation;
        pending=null;preview();
        if(selected.size>16*1024*1024){msg('文件超过 16 MB，请选择单个 UI 主题 JSON。');return}
        try{
            const raw=await selected.text();
            if(id!==generation||!dialog.open)return;
            const input=JSON.parse(raw.replace(/^\ufeff/,''));
            const data=colours(input),sample=palette(data);
            if(!sample){msg('没有识别到正文色和背景色。请使用酒馆导出的 UI 主题 JSON。');return}
            pending={data,sample,name:cleanName(input.name)||cleanName(selected.name.replace(/\.json$/i,''))||'自选配色'};
            preview();msg('请先确认预览。应用后会替换上次保存在本机的配色。');
            q('[data-b=apply]').scrollIntoView({block:'nearest'});
        }catch{if(id===generation)msg('读取失败。请选择格式正确的 UI 主题 JSON。')}
    });
    listen(dialog,'click',e=>{
        e.stopPropagation();
        const key=e.target.closest('button[data-b]')?.dataset.b;
        if(key==='close'){close();return}
        if(key==='inherit'){
            delete state.byTheme[themeKey(target())];save('已恢复通用设置。');refresh();return;
        }
        if(key==='switch'){
            const value=select.value;if(!value)return;
            if(!switchHost(value)){msg('主题不可用，请重新选择。');return}
            close();changed(true);return;
        }
        if(key==='native'){
            lastOptions=Array.from(select.options,o=>o.value);expecting=true;
            msg('完成酒馆导入后，从上方列表选择新主题。');
            const input=byId('ui_preset_import_file')||byId('ui_preset_import_button');
            if(input)input.click();else msg('此版本没有导入入口，可在酒馆的用户设置中导入。');
        }
        if(key==='file')file.click();
        if(key==='apply'){
            if(pending){state.data=pending.data;state.name=pending.name;ready=pending.sample;pending=null}
            if(!ready)return;
            if(kind==='native')state.enabled=true;
            else remember(current(),{ink:true,paper:false});
            state.paperHost='';
            save(kind==='off'?'已保存。切换到书房内置主题或开启阅读工具、书房排版后生效。':
                kind==='tools'?'已应用到阅读工具，原主题正文保持不变。':'已应用到本机书房。切换内置纸色即可恢复。');preview();
        }
        if(key==='reset'){
            generation++;pending=null;
            if(kind==='native')state.enabled=false;else remember(current(),{ink:false,paper:false});
            state.paperHost='';
            save(ready?'已恢复原配色。上次导入的颜色仍可再次应用。':'已恢复主题原配色。');preview();
        }
        if(key==='forget'&&ready&&!useInk()&&!pending){
            state.enabled=false;for(const item of Object.values(state.byTheme))item.ink=false;
            generation++;ready=null;state.data=undefined;state.name='';
            save('已移除本机保存的配色，原文件保持不变。');preview();
        }
    });
    function reset(internal=false){
        const name=current(),id=themeKey(name),old=get(name);
        const isExternal=specific(name)&&['fit','blend','tools'].includes(kind)&&name===resolvedName;
        const paper=internal&&isExternal&&kind!=='tools';
        if(!useInk()&&usePaper()===paper)return;
        const before={enabled:state.enabled,paperHost:state.paperHost},data=state.data;
        if(isExternal)remember(name,{paper,ink:false});
        else{state.enabled=false;state.paperHost=''}
        const after=get(name);write(key,state);
        return ()=>{
            if(name!==current()||data!==state.data||after!==get(name)||useInk())return;
            if(old)state.byTheme[id]=old;else delete state.byTheme[id];
            Object.assign(state,before);write(key,state);
        };
    }
    let resolvedName='';
    function resolve(native){
        resolvedName=current();
        const rule=get(current())||state;
        kind=native?'native':rule.mode==='blend'&&!rule.classic?'fit':rule.mode;
        hostPalette=native||kind==='off'?null:hostColours();
        return kind;
    }
    function sample(kind){
        if(useInk())return ready;
        return (['fit','blend'].includes(kind)&&!usePaper())||kind==='tools'?hostPalette||looks[0]:null;
    }
    return {open,close,refresh,resolve,reset,sample,get custom(){return useInk()},get builtIn(){return usePaper()}};
}
