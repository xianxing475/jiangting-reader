import {toolbar,mobileTools} from './views.js';
import {viewControls,paintView} from './preferences.js';
import {rates,velocity} from './presets.js';
import { looks, originals } from './palettes.js';
import {illustration,faces,fontRoles,faceById} from './collection.js';
import { defaults,range,tools,look,clamp } from './state.js';

export const glyphs={
    bolt:'M14 2 4 14h7l-1 8 10-12h-7l1-8Z',
    hub:'M4 12h.2m7.8 0h.2m7.8 0h.2 M3 12a1 1 0 102 0 1 1 0 10-2 0M11 12a1 1 0 102 0 1 1 0 10-2 0 M19 12a1 1 0 102 0 1 1 0 10-2 0',
    quote:'M10 5Q4 7 4 13v5h6v-6H7q0-3 3-4zM20 5q-6 2-6 8v5h6v-6h-3q0-3 3-4z',
    big:'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 16l8-8M10 8h6v6',
    copy:'M9 8h11v13H9zM5 16H3V3h11v2',
    reply:'M10 5l-7 6 7 6v-4q8-1 11 6 0-11-11-11z',
    brand:'M3 17Q7 12 11 15T21 14 M4 21Q8 17 12 19T21 18 M2 12L8 5L12 10L16 7L22 13 M17 3h.01',
    shelf:'M3 5h4v15H3z M9 3h4v17H9z M15 6l4-1 3 14-4 1z',
    toc:'M8 5h13M8 12h13M8 19h13 M3 5h.3M3 12h.3M3 19h.3',
    marks:'M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z M9 8h6',
    reading:'M3 5Q7 3 12 6Q17 3 21 5V20Q17 18 12 21Q7 18 3 20Z M12 6V21M6.1 9H9M7.6 9v5M15 9h3M15 13h3',
    night:'M20.7 15.1A9.1 9.1 0 018.9 3.3 9.2 9.2 0 1020.7 15.1Z M16 4v5M13.6 6.5h5',
    day:'M5 12a7 7 0 1014 0 7 7 0 10-14 0 M12 1v1M12 22v1M1 12h1M22 12h1M4 4l1 1M19 19l1 1M4 20l1-1M19 5l1-1',
    focus:'M3 9V4h5 M16 4h5v5M21 15v5h-5 M8 20H3v-5M7.5 12h9',
    exit:'M8 4v5H3 M21 9h-5V4M16 20v-5h5 M3 15h5v5',
    auto:'M7 4v16l13-8Z',
    pause:'M8 5v14M16 5v14',
    bar:'M3 8V4h18v4l-2 3H5z M5 11v9h14v-9M10 20v-5h4v5M8 4L7 10M16 4l1 6',
    close:'M6 6l12 12M18 6L6 18',
    reset:'M3 4v6h6 M3.8 9a9 9 0 111 8',
    check:'M4 12l5 5L20 6',
    minus:'M5 12h14',
    plus:'M12 5v14M5 12h14',
    up:'M6 15l6-6 6 6',
    down:'M6 9l6 6 6-6',
    right:'M9 6l6 6-6 6',
    left:'M15 6l-6 6 6 6',
    edit:'M4 16L16 4l4 4L8 20H4z M14 6l4 4',
    trash:'M4 6h16M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7',
    search:'M4 10a6.5 6.5 0 1013 0 6.5 6.5 0 10-13 0 M15 15l6 6',
    expand:'M3 6h18M3 12h13M3 18h8M16 18l2 2 3-4',
    time:'M3 12a9 9 0 1018 0 9 9 0 10-18 0M12 6v6l4 2',
    pin:'M4 9V4h5 M15 4h5v5M20 15v5h-5M9 20H4v-5M9 12a3 3 0 106 0 3 3 0 10-6 0',
    load:'M12 4v12M7 9l5-5 5 5M4 15v5h16v-5',
    save:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
    bookmark:'M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z M9 9h6M12 6v6',
    write:'M4 19Q4 8 20 3q-2 7-6 10h-3l1 2-4 2M3 21L16 8M12 21h9',
    settings:'M4 7h7M15 7h5M4 17h3M11 17h9M11 7a2 2 0 104 0 2 2 0 10-4 0M7 17a2 2 0 104 0 2 2 0 10-4 0',
    stack:'M3 8l9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',
    leaf:'M4 16Q2 5 21 3Q21 22 7 19M3 21L15 9',
    activity:'M2 12h5l3-8 4 16 3-8h5',
    star:'M12 3l2.8 5.7 6.2.9-4.5 4.3 1.1 6.1-5.6-2.9L6.4 20l1.1-6.1L3 9.6l6.2-.9z'
};
export const titles={story:'故事',companion:'工具',toc:'目录',marks:'书签',reading:'阅读',night:'夜间',day:'日间',focus:'沉浸',mega:'MEGA',exit:'退出',bar:'酒馆',shelf:'书架',auto:'滚读',pause:'暂停',options:'偏好',art:'外观',tools:'工具栏',profiles:'我的方案',plans:'搭配'};
export const icon=(name,size=20)=>'<svg data-jt-glyph="'+name+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.76" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
export const btn=(id,label,inside,cl='',attrs='')=>'<button type="button" class="'+cl+'" data-jt="'+id+'" title="'+label+'" aria-label="'+label+'" '+attrs+'>'+inside+'</button>';
export const tool=(name,badge=name,custom='')=>btn(name,custom||titles[badge],icon(badge,21)+'<span>'+(custom||titles[badge])+'</span>','jt2-tool');
export const node=(tag,cl,txt='')=>{const e=document.createElement(tag);if(cl)e.className=cl;e.textContent=txt;return e};
export const make=(tag,id,html,cls='jt2-ui')=>{const e=node(tag,cls);e.id=id;e.innerHTML=html;return e};
export const text=(sel,v,root=document)=>{const n=root.querySelector(sel);const val=String(v);if(n&&n.textContent!==val)n.textContent=val};
const choose=(key,label,options)=>'<div class="jt2-pref"><span>'+label+'</span><select data-select="'+key+'" aria-label="'+label+'">'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></div>';
export const proseChoice='<div class="jt2-pref jt2-prose-pref"><div>正文适配<small class="jt2-prose-hint" aria-live="polite"></small></div>'+
    '<select data-select="prose" aria-label="正文适配"><option value="smart">智能兼容</option><option value="book">书房优先</option><option value="card">原卡优先</option></select></div>';
const proseHints={smart:'正文跟随书房，保留卡片组件',book:'正则影响字体时，扩大正文识别范围',card:'保留卡片自带的字体与排版'};
const toggle=(k,title,caption='')=>'<div class="jt2-pref"><div>'+title+(caption?'<small>'+caption+'</small>':'')+'</div>'+btn('toggle-'+k,title,'<span></span>','jt2-toggle','role="switch" data-toggle="'+k+'"')+'</div>';
const segment=(key,options,label)=>'<div class="jt2-segment" role="group" aria-label="'+label+'">'+options.map(([v,t])=>btn('set-'+key+'-'+v,t,t,'','data-seg="'+key+'" data-choice="'+v+'"')).join('')+'</div>';
const sub=(title,extra='')=>'<div class="jt2-heading"><strong>'+title+'</strong>'+extra+'</div>';
const setBtn=(key,label,ico,css='')=>btn(key,label,icon(ico,16)+label,'jt2-link '+css);
function slider(k,t){
 const [lo,hi,step]=range[k];
 const input='<input type="range" id="jt2-'+k+'" data-range="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" aria-label="'+t+'">';
 return '<div data-row="'+k+'" class="jt2-row"><label for="jt2-'+k+'">'+t+'</label><div class="jt2-track">'+
 (k==='size'?btn('smaller','减小字号',icon('minus',16),'jt2-square')+input+btn('bigger','增大字号',icon('plus',16),'jt2-square'):input)+
 '</div><output for="jt2-'+k+'"></output></div>'
}
export function setSlider(el,v,unit){
    const num=clamp(v,+el.min,+el.max);
    el.value=String(num);
    el.style.setProperty('--pos',(num-el.min)/(el.max-el.min)*100+'%');
    const s=Number(num.toFixed(2))+unit;
    el.setAttribute('aria-valuetext',s);
    const out=el.closest('.jt2-row')?.querySelector('output');if(out)out.value=s;
}
const themeDeck=()=>'<div class="jt2-looks">'+originals.map(p=>btn('look-'+p.id,p.title+' · '+p.verse,
    '<img src="'+new URL('art/'+p.id+'-mini.webp',import.meta.url).href+'" alt="" draggable="false"><span>'+p.title+'</span><i>'+icon('check',12)+'</i>',
    'jt2-look '+(p.dark?'is-evening':''),'data-look="'+p.id+'"')).join('')+'</div>';
const fontList=segment('font',[['song','宋体'],['sans','黑体'],['kai','楷体'],['local','本地']],'正文字体');
const modeSwitch=segment('mode',[['novel','小说'],['scene','剧情'],['talk','对话']],'消息排版');
const paceSwitch=segment('pace',rates,'按行高自动调速');
const paceSettings=paceSwitch+slider('speed','滚速')+'<small class="jt2-pace-note"></small>'+
    toggle('rhythm','按内容放慢','分段、章名和插图处留出时间')+
    toggle('paceMemory','记住我的节奏','参考暂停后的回读与快进，关闭即清除');
const group=(title,body,expanded=false)=>'<details class="jt2-more"'+(expanded?' open':'')+'><summary>'+title+icon('down',16)+'</summary>'+body+'</details>';
const deviceToggle=(k,label)=>toggle(k,label).replace('data-toggle','data-device');
const handset=choose('hand','操作侧',[['left','左手'],['right','右手']])+toggle('safeTouch','防止误切回复','保护输入框、选区与旧楼层的横滑操作');
const desktop=deviceToggle('pin','保持侧栏展开')+deviceToggle('icons','工具栏只显示图标')+
    toggle('dockNative','默认显示酒馆工具')+
    '<p class="jt2-help jt3-keys">Alt + R 阅读设置　Alt + I 沉浸　Alt + B 书签</p>';
const layoutSwitch=choose('layout','界面布局',[['auto','自动识别'],['mobile','手机'],['desktop','电脑']]).replace('data-select','data-interface');
const frameSwitch=choose('frames','深色卡片底色',[['auto','智能适配'],['light','兼容透明'],['off','保持原样']]).replace('data-select','data-interface')+
    '<p class="jt2-help">状态栏四周仍有白底时，试试「兼容透明」。卡片自带夜间配色时可选「保持原样」。</p>';
const recent='<section id="jt2-last" hidden>'+sub('最近的长回复','<small></small>')+
    '<div class="jt2-segment">'+btn('reply-head','从这条回复开头读','从头读')+btn('reply-resume','接着上次的位置阅读','接着读')+'</div></section>';
const rp=choose('shortcuts','书写工具',[['typing','输入时显示'],['always','常驻'],['off','隐藏']])+
    toggle('drafts','本机草稿','按聊天保存，关闭后停止读写')+
    btn('custom-write','设置书写工具',icon('write',17)+'符号、常用语与快捷回复'+icon('right',17),'jt2-navigate')+
    setBtn('clear-drafts','清除本机书房草稿','trash');
const selectMenu=choose('selectionMenu','划词菜单',[['study','书房菜单'],['native','原生菜单'],['both','同时使用']]);
const more=(name,title)=>btn(name,title,title+icon('right',14),'jt2-link jt33-more');
const fontSettings=group('分项字体',[['font','正文'],...fontRoles].map(([k,title])=>choose(k,title,[
    ...(k==='font'?[]:[['inherit','跟随正文']]),...faces.map(f=>[f.id,f.id==='local'?'导入本地字体…':f.name])])).join('')+
    '<small class="jt2-help">每项可指定不同文件，分项设置会随本机方案保存。移除文件后会回退到默认字体。</small>');
const reading=mobile=>nav('proof','用当前剧情试排','reading')+nav('ink','字体颜色','brand')+sub('消息样式',more('comfort','帮我调一调'))+modeSwitch+
    '<div id="jt3-mode-note" class="jt2-help"></div>'+
    sub('正文字体',more('fonts','更多字体')+setBtn('import-font','导入字体','load'))+fontList+'<small id="jt33-current-face" class="jt2-muted" hidden></small>'+ 
    '<div class="jt2-fontnote" hidden><small></small>'+setBtn('forget-font','移除','close')+'</div>'+
    '<div class="jt2-rows">'+slider('size','字号')+slider('line','行距')+slider('gap','段距')+(mobile?slider('margin','页边'):slider('width','页宽'))+'</div>'+
    toggle('indent','首行缩进两字')+
    group('文字细节',slider('letter','字距')+slider('weight','字重')+
        choose('align','正文对齐',[['justify','两端对齐'],['left','靠左']])+
        choose('title','章节标题',[['classic','古典题花'],['simple','简约居中'],['start','靠左']])+
        toggle('quote','对白着色')+toggle('aside','弱化斜体旁白')+toggle('actors','群聊角色分色'));
const appearance=(mobile,touch,fit,downloads)=>{
    const available=looks.filter(t=>downloads.available(t.id)),lookOptions=available.map(t=>[t.id,t.title]);
    return nav('plans','搭配与个人方案','stack')+sub('主题',more('styles','更多风格')+'<label class="jt2-native">酒馆主题 '+icon('down',14)+'<select id="jt2-themes" aria-label="全部酒馆主题"></select></label>')+
    btn('bridge','导入与搭配',icon('load',17)+'导入与搭配'+icon('right',16),'jt2-navigate jt32-external')+
    '<small class="jt2-help" id="jt32-status" hidden></small>'+themeDeck()+
    sub('纸张'+(mobile||fit?'':'与边景'))+'<div id="jt2-scene"><div><strong></strong><small></small></div></div>'+
    choose('paper','纸张配色',[['match','跟随主题'],...lookOptions])+
    (mobile||fit?'':choose('art','窗外风景',[['match','跟随主题'],['plain','纯色'],['original','酒馆背景'],...lookOptions])+toggle('motion','窗外微景','流畅优先时暂停'))+
    '<section class="jt36-material">'+choose('texture','纸张材质',[['match','风格原配'],['plain','纯净'],['xuan','宣纸'],['vellum','羊皮纸'],['book','书籍纸'],['kraft','牛皮纸'],['letter','信笺'],['grid','方格纸'],['glass','磨砂']])+
    '<div class="jt36-swatches" aria-label="纸张对比"><span>原纸</span><span>此刻的纸面</span></div>'+
    slider('grain','纹理浓度')+'</section>'+toggle('pageShade','页边阴影','入戏时在纸张两侧添加光影，关闭后保留天气效果')+
    sub('日夜轮换')+segment('auto',[['off','手动'],['system','跟随系统'],['clock','定时']],'自动换色')+
    '<div id="jt2-clock">'+choose('light','日间',available.filter(t=>!t.dark).map(t=>[t.id,t.title]))+
    choose('dark','夜间',available.filter(t=>t.dark).map(t=>[t.id,t.title]))+
    '<div id="jt2-times"><label>日间开始<input type="time" data-time="morning"></label><label>夜间开始<input type="time" data-time="evening"></label></div></div>'+
    setBtn('match-theme','恢复主题外观','reset');
};
const guide=()=>nav('guide','书房手册','reading');
export const lightning=()=>btn('mega','MEGA 沉浸',icon('bolt',18),'jt36-bolt');
const smart=()=>'<section class="jt36-mode">'+sub('书房模式',more('smart-settings','整理设置'))+
    '<div class="jt2-segment">'+btn('standard','普通模式','普通模式')+btn('smart','智能模式',icon('bolt',15)+'智能模式')+
    '</div><small class="jt2-help" data-mode-info></small></section>';
const immersion=(mobile,island=false,tools=false)=>viewControls({choose,toggle,slider,btn,icon,segment,setBtn},mobile,island,tools);
const findSettings=()=>'<label class="jt39-search">'+icon('search',17)+
    '<input type="search" autocomplete="off" aria-label="搜索书房设置" placeholder="搜索设置，如字体、阴影、浮窗" id="jt39-find"></label>'+
    '<div id="jt39-results" aria-live="polite" hidden></div>';
const performanceChoice=choose('performance','性能模式',[['balanced','智能平衡'],['smooth','流畅优先'],['full','完整效果']]).replace('data-select','data-interface')+
    '<small class="jt2-help" data-performance></small>';
const quickTools=()=>nav('tools','定制工具栏','settings');
// The same four destinations serve both the desktop rail and the mobile sheet.
const mainPages=['reading','art','story','options'];
const storyLink=(id,title,glyph,hint='')=>btn(id,title,icon(glyph,19)+
    '<span>'+title+(hint?'<small>'+hint+'</small>':'')+'</span>'+icon('right',14),'jt39-story-link');
const story=()=>'<section class="jt39-story">'+
    '<div class="jt39-where"><span>当前进度</span><small data-story-progress></small></div>'+
    '<div class="jt39-pair">'+storyLink('toc','目录','toc')+storyLink('marks','书签','marks')+'</div>'+
    sub('入戏')+storyLink('stage','本页互动','brand','剧情物品、角色对白与前文呼应')+
    '<div class="jt39-pair">'+storyLink('parallel','候选对照','stack')+storyLink('stage-settings','入戏设置','settings')+'</div>'+
    sub('剧情与记录')+'<div class="jt39-pair">'+storyLink('archive','故事档案','bookmark')+
    storyLink('recap','前情回顾','reply')+storyLink('recall','查前文','search')+storyLink('metrics','阅读足迹','activity')+
    '</div>'+nav('shelf','我的书架','shelf')+'</section>';
const options=(mobile,touch,fit)=>findSettings()+immersion(mobile||touch,fit)+
    (fit?'':quickTools())+performanceChoice+
    group('智能整理',smart())+group('阅读习惯',
    toggle('resume','接续上次阅读')+(fit?'':toggle('readout',mobile?'底部阅读工具':'显示阅读进度')+
    toggle('softRead','阅读时淡化工具'))+
    toggle('avatar','显示我的头像')+toggle('quietMeta','淡化时间与操作')+
    toggle('finish','在目录显示新回复')+toggle('smartFollow','读前文时留在原处')+selectMenu)+
    (mobile?btn('focus','切换沉浸阅读',icon('focus',17)+'切换沉浸阅读','jt2-navigate','hidden'):'')+
    group('角色扮演与书写',rp)+
    group('自动滚读',paceSettings+btn('auto','自动滚读',icon('auto',16)+'开始滚读','jt2-wide jt2-autobtn'))+
    (fit?group('悬浮工具',setBtn('reset-launch','重置悬浮按钮','reset')+toggle('safeTouch','防止误切回复')):mobile?touch?group('手机操作',handset):'':group('电脑操作',desktop))+
    group('兼容与界面',proseChoice+frameSwitch+choose('motionUI','界面动效',[['full','完整'],['soft','简约'],['off','关闭']])+layoutSwitch)+
    group('数据与帮助',guide()+
    btn('diagnose','诊断中心与运行日志',icon('activity',18)+'诊断中心<span class="jt3-log-link">'+(document.body.classList.contains('jt3-notice')?'建议检查':'自检与日志')+'</span>'+icon('right',17),'jt2-navigate')+
    btn('profiles','保存与分享方案',icon('stack',17)+'我的方案'+icon('right',17),'jt2-navigate')+
    nav('storage','本地数据管理','stack')+nav('backup','备份与迁移','save'))+
    '<div class="jt2-note">星邪书房1.8<small>阅读偏好与草稿仅保存在本机。</small></div>';
const nav=(name,label,glyph)=>btn(name,label,icon(glyph,17)+label+icon('right',15),'jt2-navigate');
const companion=(mobile,touch,fit)=>
    '<div class="jt33-actions">'+btn('focus','沉浸阅读',icon('focus',19)+'<span>沉浸</span>','jt2-filled')+
    lightning()+btn('auto','自动滚读',icon('auto',18)+'滚读','jt2-autobtn')+'</div>'+
    '<div class="jt33-progress" aria-live="off"></div>'+
    nav('story','故事','bookmark')+nav('shelf','我的书架','shelf')+
    (fit?nav('reading','阅读设置','reading'):nav('preferences','阅读偏好','settings'))+
    nav('bridge','导入与搭配','load')+
    group('滚读速度',paceSettings)+
    '<small class="jt2-help jt33-hint">'+(fit?'书房排版 · 根据当前美化调整正文。':'仅阅读工具 · 保留当前美化与正文。')+'</small>';
const preferences=(mobile,touch)=>immersion(mobile||touch,true,true)+group('智能整理',smart())+guide()+selectMenu+toggle('resume','接续上次阅读') +
    toggle('finish','在目录显示新回复')+toggle('smartFollow','读前文时留在原处')+group('角色扮演与书写',rp)+
    group('更多操作',setBtn('reset-launch','重置悬浮按钮','reset')+toggle('safeTouch','防止误切回复'))+
    nav('storage','本地数据管理','stack')+nav('backup','备份与迁移','save')+
    nav('diagnose','诊断中心','activity');
const pages={story,companion,preferences,styles:'',fonts:fontSettings,plans:'',reading,art:appearance,options,
 tools:mobile=>'<p class="jt2-help">'+(mobile?'选择最多五个常用工具，阅读入口始终保留。沉浸中的退出和书写不受影响。':'调整常驻工具及顺序。阅读和酒馆入口始终保留。')+'</p><div id="jt2-order"></div>'+setBtn('reset-tools','恢复工具栏','reset'),
 profiles:sub('我的方案','<span class="jt2-muted" id="jt2-slots"></span>')+
    '<div class="jt2-inputline"><input type="text" id="jt2-scheme-name" maxlength="28" placeholder="为当前搭配起个名字" aria-label="方案名称">'+
    btn('save-profile','保存方案','保存','jt2-filled')+'</div><div id="jt2-schemes"></div>'+
    sub('分享排版')+'<div class="jt2-pair">'+setBtn('export','导出全部','save')+setBtn('import','导入预览','load')+'</div>'+
    '<p class="jt2-help">星标后可在搭配页一键使用。点方案旁的「… → 分享方案」下载单套文件。导入时可先预览，文件不含聊天、书签和字体文件。</p>',
 entries:recent+'<div class="jt38-toc">'+setBtn('stage','本页互动','brand')+setBtn('parallel','候选对照','stack')+'</div>'+'<div class="jt2-overview"><span></span><div></div><small></small></div>'+
    '<div class="jt2-progress"><input type="range" aria-label="跳转阅读进度" id="jt2-progress" min="0" max="1000" step="1">'+
    '<output id="jt2-percent" for="jt2-progress">0%</output></div>'+
    '<div id="jt2-resume" hidden>'+btn('resume','继续上次阅读',icon('pin',16)+'继续上次阅读','jt2-link')+btn('dismiss-resume','忽略进度','忽略','jt2-link')+'</div>'+
    '<div class="jt2-locate"><label>'+icon('search',17)+'<input type="search" id="jt2-query" autocomplete="off" placeholder="搜索章节或输入楼层号" aria-label="搜索或定位"></label>'+
    btn('goto-floor','定位楼层','定位','jt2-link')+btn('recall','查前文','查前文','jt2-link')+'</div>'+
    '<div class="jt2-heading"><strong id="jt2-count"></strong><div class="jt34-actions">'+more('recap','前情回顾')+more('archive','故事档案')+'</div>'+btn('create','新增',icon('plus',16)+'添加','jt2-link')+'</div>'+
    '<div id="jt2-editor" hidden><div class="jt2-inputline"><input id="jt2-item-name" type="text" maxlength="72" placeholder="名称" aria-label="名称">'+
    '<label>#<input id="jt2-item-id" type="number" inputmode="numeric" min="0" aria-label="楼层号"></label></div>'+
    '<div class="jt2-end">'+btn('editor-cancel','取消','取消','jt2-link')+btn('editor-save','保存','保存','jt2-filled')+'</div></div>'+
    '<div id="jt2-index"></div>',
};
export function buildPanel(){
    const panel=make('aside','jt2-panel',
    '<header><h2 id="jt2-title" aria-live="polite"></h2>'+btn('undo','撤销方案切换',icon('reset',16)+'撤销','jt2-link','hidden')+setBtn('reset','重置排版','reset')+btn('chapter-settings','章节设置',icon('settings',15)+'章节设置','jt2-link','hidden')+btn('close','关闭面板',icon('close'),'jt2-icon')+'</header>'+
    '<nav class="jt2-tabs"></nav><div class="jt2-content"></div>'+
    '<div class="jt2-alert" role="status" hidden></div>'+
    '<div id="jt2-confirm" hidden><span></span><div class="jt2-end">'+btn('decline','取消','取消','jt2-link')+btn('confirm','确认','确认','jt2-filled')+'</div></div>');
    panel.setAttribute('aria-labelledby','jt2-title');panel.hidden=true;
    return panel;
}
const paneLabel={story:'故事',styles:'更多风格',fonts:'更多字体',preferences:'阅读偏好',companion:'星邪书房',plans:'搭配',reading:'阅读设置',art:'外观',options:'偏好',toc:'剧情目录',marks:'我的书签',profiles:'我的方案',tools:'定制工具栏'};
export function showPage(panel,name,mobile,touch,downloads){
    const entries=['toc','marks'].includes(name), settings=mainPages.includes(name);
    const island=panel.closest('#jt32-tools'),fit=island?.dataset.mode==='fit';
    const back=({toc:'story',marks:'story',plans:'art',tools:'options',profiles:'options',styles:'art',fonts:'reading',preferences:'companion'})[name]||(island&&settings?'companion':'');
    panel.dataset.page=name;
    const changes=panel.querySelector('.jt2-content');
    const content=pages[entries?'entries':name];
    changes.innerHTML=typeof content==='function'?content(mobile,touch,fit,downloads):content;
    if(touch)changes.querySelector('.jt3-keys')?.remove();
    if(name==='marks')changes.querySelector('[data-jt=recall]')?.remove();
    if(entries)changes.querySelector(name==='marks'?'[data-jt=recap]':'[data-jt=archive]')?.remove();
    panel.querySelector('header h2').innerHTML=(back?btn(back,'返回'+titles[back],icon('left',19),'jt2-icon'):'<i></i>')+paneLabel[name];
    panel.querySelector('[data-jt="reset"]').hidden=name!=='reading';
    panel.querySelector('[data-jt=chapter-settings]').hidden=name!=='toc';
    const tabs=panel.querySelector('.jt2-tabs');
    const names=entries?['toc','marks']:settings&&(!island||fit)?mainPages:[];
    tabs.setAttribute('aria-label',entries?'故事目录与书签':'书房设置');
    tabs.hidden=!names.length;
    tabs.innerHTML=names.map(k=>btn(k,titles[k],titles[k],'','aria-pressed="'+(name===k)+'"')).join('');
    panel.querySelector('#jt2-confirm').hidden=true;
}
export function showOrder(parent,prefs,mobile){
    const order=mobile?prefs.phoneBar||toolbar:prefs.order||defaults;
    const list=[...order,...(mobile?mobileTools:tools).filter(k=>!order.includes(k))];
    parent.innerHTML=list.map(k=>{
        const i=order.indexOf(k),pinned=['bar','reading'].includes(k);
        return '<div class="jt2-order-row" data-id="'+k+'">'+icon(k==='mega'?'bolt':k,18)+'<span>'+titles[k]+'</span>'+
        btn('up-'+k,'上移'+titles[k],icon('up',16),'jt2-icon',i<=0?'disabled':'')+
        btn('down-'+k,'下移'+titles[k],icon('down',16),'jt2-icon',i<0||i>=order.length-1?'disabled':'')+
        btn('keep-'+k,'常驻'+titles[k],icon('check',14),'jt2-keep','aria-pressed="'+(i>=0)+'" '+(pinned?'disabled':''))+'</div>'
    }).join('');
}
export function renderControls(panel,p,{art,paper,scheme,base,font,narrow,visibleWidth,screenWidth,pigment,borrowed,fit},opts){
    const page=panel.dataset.page;
    const q=s=>panel.querySelector(s),all=s=>[...panel.querySelectorAll(s)];
    const hasWidth=!narrow&&!document.body.classList.contains('movingUI');
    if(page==='reading'){
        const fontChoice=(p.font==='local'&&!font)?'song':p.font;
        const modeNote=q('#jt3-mode-note');
        if(modeNote){
            const entry=looks.find(t=>t.id===paper&&t.extra);
            if(entry)modeNote.dataset.folio=entry.title+' · '+entry.verse;
            else delete modeNote.dataset.folio;
        }
        const extra=q('#jt33-current-face');
        extra.hidden=!faceById(fontChoice).kind;
        if(!extra.hidden)extra.textContent='当前 · '+faceById(fontChoice).name;
        if(q('#jt2-width'))q('#jt2-width').max=String(Math.max(560,Math.floor(Math.min(1240,screenWidth-120)/10)*10));
        if(q('#jt2-margin'))q('#jt2-margin').max=screenWidth<420?'36':'56';
        text('#jt3-mode-note',fit?({novel:'连贯阅读，保留原主题的消息布局。',scene:'在原有布局中突出对白与旁白。',talk:'在原有消息内区分对话，保留卡片宽度。'})[p.mode]:({novel:'连续书页，点页边的省略号可展开消息操作。',scene:'保留人物署名，区分对白和叙述。',talk:'双方左右分列，卡片组件保持原宽。'})[p.mode],panel);
        q('[data-toggle=indent]').closest('.jt2-pref').hidden=p.mode==='talk';
        q('.jt2-fontnote').hidden=!font||(!p.font?.startsWith('file.')&&p.font!=='local');
        text('.jt2-fontnote small',font,panel);
        q('.jt2-fontnote small').title=font;
        q('[data-jt=smaller]').disabled=(p.size??base.size)<=14;
        q('[data-jt=bigger]').disabled=(p.size??base.size)>=32;
        for(const b of all('[data-seg=font]'))b.setAttribute('aria-pressed',String(b.dataset.choice===(fontChoice?.startsWith('file.')?'local':fontChoice)));
    }
    if(page==='art'){
        for(const b of all('[data-seg=auto]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.auto));
        q('#jt2-clock').hidden=p.auto==='off';q('#jt2-times').hidden=p.auto!=='clock';
        const info=q('#jt32-status');
        info.hidden=!pigment;
        if(pigment)info.textContent=pigment;
        const sample=q('#jt2-scene');
        const image=borrowed&&fit?null:look(narrow||fit?paper:art);
        const paperTitle=borrowed?'借用配色':look(paper)?.title||'原色';
        const showScene=!narrow&&image&&image.title!==paperTitle;
        sample.style.backgroundImage=image?'url("'+illustration(image,image.extra?'mini':'L')+'")':'none';
        sample.style.backgroundColor='var(--jt-page)';
        text('strong',borrowed&&fit?'跟随当前美化':image?.verse||(art==='plain'?'素纸':'酒馆背景'),sample);
        text('small',showScene?paperTitle+' · '+image.title:paperTitle,sample);
        for(const input of all('[data-time]'))if(document.activeElement!==input)input.value=p[input.dataset.time];
    }
    for(const el of all('[data-device]'))el.setAttribute('aria-checked',String(opts[el.dataset.device]));
    for(const el of all('[data-interface]'))el.value=opts[el.dataset.interface];
    if(page==='options'&&q('[data-jt=focus]'))q('[data-jt=focus]').hidden=(p.readout&&(p.phoneBar||toolbar).includes('focus'))||!!panel.closest('#jt32-tools');
    if(page==='companion'){
        const el=q('[data-jt=focus]'),active=document.body.classList.contains('jt33-focus');
        el.setAttribute('aria-pressed',String(active));el.setAttribute('aria-label',active?'退出沉浸':'沉浸阅读');
        text('span',active?'退出沉浸':'沉浸',el);
    }
    if(page==='tools')showOrder(q('#jt2-order'),p,narrow);
    for(const b of all('[data-seg=pace]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.pace));
    text('.jt2-pace-note',p.pace==='manual'?'手动速度 · 选上方档位可随行高调速':'随字号与行距调整 · 拖动滑杆改用固定速度',panel);
    for(const b of all('[data-seg=mode]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.mode));
    text('.jt2-prose-hint',proseHints[p.prose],panel);
    for(const select of all('[data-select]')){
        const k=select.dataset.select;
        select.value=p[k];
        if(select.selectedIndex<0)select.value=({paper:'match',art:'match',light:'day',dark:'night'})[k]||'';
    }
    for(const toggle of all('[data-toggle]'))toggle.setAttribute('aria-checked',String(Boolean(p[toggle.dataset.toggle]??base[toggle.dataset.toggle])));
    if(page==='options'||page==='preferences'){
        paintView(panel,p);
        text('[data-performance]',({
            balanced:'滑动和打字时减轻动效，停下后恢复。',
            smooth:'优先保证滚动流畅，暂停纸纹和动态装饰，保留对白颜色。',
            full:'保留滚动时的环境动效，仍尊重系统减少动态效果设置。'
        })[opts.performance],panel);
    }
    for(const el of all('[data-range]')){
        const k=el.dataset.range, unit=({size:' px',line:' 倍',gap:' 字',letter:' 字',weight:'',speed:' px/s',grain:'%',opacityMega:'%'})[k]??' px';
        setSlider(el,k==='speed'?velocity(p,base):p[k]??base[k],unit);
    }
    if(page==='art'){
        const inactive=opts.lite||fit&&!document.body.hasAttribute('data-jt33-paper');
        q('[data-select=texture]').disabled=inactive;
        q('.jt36-swatches').hidden=inactive;
        q('[data-row=grain]').hidden=inactive||p.texture==='plain';
        let info=q('.jt36-material small');
        if(!info){info=node('small','jt2-help');q('.jt36-material').append(info)}
        info.textContent=inactive?(opts.lite?'流畅优先已暂停纸张材质。':'当前保留外部美化，请先选择书房纸色。'):'';info.hidden=!inactive;
        const motion=q('[data-toggle=motion]');if(motion)motion.disabled=opts.lite;
        for(const b of all('[data-look]'))b.setAttribute('aria-pressed',String(!borrowed&&b.dataset.look===scheme));
    }
    const hint=page==='reading'&&hasWidth&&Math.min(p.width??base.width,screenWidth-120)>visibleWidth+2?'收起后显示完整页宽':
        ['toc','marks'].includes(page)?'仅当前聊天 · 本地保存':
        p.auto!=='off'&&page==='reading'?'正在自动切换日夜':'偏好保存在此浏览器';
    text('#jt2-hint',hint,panel)
}
