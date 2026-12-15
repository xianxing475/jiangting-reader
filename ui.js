import {rates,velocity} from './presets.js';
import { looks } from './palettes.js';
import { defaults,range,tools,look,clamp } from './state.js';

export const glyphs={
    hub:'M4 12h.2m7.8 0h.2m7.8 0h.2 M3 12a1 1 0 102 0 1 1 0 10-2 0M11 12a1 1 0 102 0 1 1 0 10-2 0 M19 12a1 1 0 102 0 1 1 0 10-2 0',
    review:'M3 5v6h6M3.5 10a9 9 0 118.5 11a9 9 0 01-7-3M12 7v5l3 2',
    compare:'M10 4H4a1 1 0 00-1 1v14a1 1 0 001 1h6zm4 0h6a1 1 0 011 1v14a1 1 0 01-1 1h-6z',
    quote:'M10 5Q4 7 4 13v5h6v-6H7q0-3 3-4zM20 5q-6 2-6 8v5h6v-6h-3q0-3 3-4z',
    big:'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 16l8-8M10 8h6v6',
    copy:'M9 8h11v13H9zM5 16H3V3h11v2',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3M12 14v3',
    reply:'M10 5l-7 6 7 6v-4q8-1 11 6 0-11-11-11z',
    brand:'M3 17Q7 12 11 15T21 14 M4 21Q8 17 12 19T21 18 M2 12L8 5L12 10L16 7L22 13 M17 3h.01',
    shelf:'M3 5h4v15H3z M9 3h4v17H9z M15 6l4-1 3 14-4 1z',
    toc:'M8 5h13M8 12h13M8 19h13 M3 5h.3M3 12h.3M3 19h.3',
    marks:'M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z M9 8h6',
    reading:'M3 5Q7 3 12 6Q17 3 21 5V20Q17 18 12 21Q7 18 3 20Z M12 6V21M6.1 9H9M7.6 9v5M15 9h3M15 13h3',
    night:'M20.7 15.1A9.1 9.1 0 018.9 3.3 9.2 9.2 0 1020.7 15.1Z M16 4v5M13.5 6.5h5',
    day:'M5 12a7 7 0 1014 0 7 7 0 10-14 0 M12 1v1M12 22v1M1 12h1M22 12h1M4 4l1 1M19 19l1 1M4 20l1-1M19 5l1-1',
    focus:'M3 9V4h5 M16 4h5v5M21 15v5h-5 M8 20H3v-5M7.5 12h9',
    exit:'M8 4v5H3 M21 9h-5V4M16 20v-5h5 M3 15h5v5',
    auto:'M7 4v16l13-8Z',
    pause:'M8 5v14M16 5v14',
    top:'M5 4h14M5 14l7-7 7 7M12 7v14',
    bottom:'M5 20h14M5 10l7 7 7-7M12 17V3',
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
    star:'M12 3l2.8 5.7 6.2.9-4.5 4.3 1.1 6.1-5.6-2.9L6.4 20l1.1-6.1L3 9.6l6.2-.9z'
};
export const titles={toc:'目录',marks:'书签',reading:'阅读',night:'夜间',day:'日间',focus:'沉浸',exit:'退出',top:'开篇',bottom:'最新',bar:'酒馆',shelf:'书架',auto:'滚读',pause:'暂停',options:'偏好',art:'纸笺',hub:'更多',tools:'工具栏',profiles:'我的方案'};
Object.assign(titles,{plans:'方案',review:'回看',compare:'对照',rp:'入戏'});
export const icon=(name,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.76" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
export const btn=(id,label,inside,cl='',attrs='')=>'<button type="button" class="'+cl+'" data-jt="'+id+'" title="'+label+'" aria-label="'+label+'" '+attrs+'>'+inside+'</button>';
export const tool=(name,badge=name,custom='')=>btn(name,custom||titles[badge],icon(badge,21)+'<span>'+(custom||titles[badge])+'</span>','jt2-tool');
export const node=(tag,cl,txt='')=>{const e=document.createElement(tag);if(cl)e.className=cl;e.textContent=txt;return e};
export const make=(tag,id,html,cls='jt2-ui')=>{const e=node(tag,cls);e.id=id;e.innerHTML=html;return e};
export const text=(sel,v,root=document)=>{const n=root.querySelector(sel);const val=String(v);if(n&&n.textContent!==val)n.textContent=val};
const choose=(key,label,options)=>'<div class="jt2-pref"><span>'+label+'</span><select data-select="'+key+'" aria-label="'+label+'">'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></div>';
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
const themeDeck=()=>'<div class="jt2-looks">'+looks.map(p=>btn('look-'+p.id,p.title+' · '+p.verse,
    '<img src="'+new URL('art/'+p.id+'-mini.webp',import.meta.url).href+'" alt="" draggable="false"><span>'+p.title+'</span><i>'+icon('check',12)+'</i>',
    'jt2-look '+(p.dark?'is-evening':''),'data-look="'+p.id+'"')).join('')+'</div>';
const fontList=segment('font',[['song','宋体'],['sans','黑体'],['kai','楷体'],['local','本地']],'正文字体');
const lookOptions=looks.map(t=>[t.id,t.title]);
const modeSwitch=segment('mode',[['novel','小说'],['scene','剧情'],['talk','对话']],'消息排版');
const paceSwitch=segment('pace',rates,'按行高自动调速');
const paceSettings=paceSwitch+slider('speed','滚速')+'<small class="jt2-pace-note"></small>';
const pages={plans:'',
 rp:sub('消息样式')+modeSwitch+
    '<div class="jt2-pref"><div>单独记住这张卡<small id="jt2-role-state"></small></div>'+btn('role','单独记住这张卡','<span></span>','jt2-toggle','role="switch"')+'</div>'+
    toggle('avatar','显示我的头像')+toggle('quietMeta','淡化时间与操作')+
    toggle('softRead','阅读时淡化工具','点一下工具栏或开始书写就会恢复')+
    toggle('autoFocus','进入聊天时自动沉浸')+toggle('cardSafe','卡片兼容','自带界面的楼层沿用基础排版')+
    sub('回复与回看')+
    toggle('finish','回复完成提示','显示字数、用时和从头阅读入口')+
    toggle('selection','选中文字时显示工具')+
    toggle('safeTouch','防止误切回复','保护输入栏、选区与旧楼层的横滑操作')+
    sub('输入辅助')+
    choose('shortcuts','书写工具',[['typing','输入时显示'],['always','常驻'],['off','隐藏']])+
    toggle('hints','输入时提示上句对白')+
    toggle('drafts','本机草稿','按聊天保存，关闭后停止读写')+
    btn('custom-write','设置书写工具',icon('write',17)+'符号、常用语与快捷回复'+icon('right',17),'jt2-navigate')+
    setBtn('clear-drafts','清除本账号的本机草稿','trash'),
 reading:sub('主题','<label class="jt2-native">全部主题 '+icon('down',14)+'<select id="jt2-themes" aria-label="全部酒馆主题"></select></label>')+themeDeck()+
    sub('正文字体',setBtn('import-font','导入字体','load'))+fontList+
    '<div class="jt2-fontnote" hidden><small></small>'+setBtn('forget-font','移除','close')+'</div>'+
    '<div class="jt2-rows">'+slider('size','字号')+slider('line','行距')+slider('gap','段距')+slider('width','页宽')+slider('margin','页边')+'</div>'+
    toggle('indent','首行缩进两字')+
    '<details class="jt2-more"><summary>更多排版'+icon('down',17)+'</summary>'+
    slider('letter','字距')+slider('weight','字重')+
    choose('align','正文对齐',[['justify','两端对齐'],['left','左对齐']])+
    choose('title','章节标题',[['classic','古典题花'],['simple','简约居中'],['start','靠左']])+
    toggle('quote','对白着色')+toggle('aside','弱化斜体旁白')+toggle('actors','群聊角色分色')+'</details>',
 art:sub('纸色与边景')+'<div id="jt2-scene"><div><strong></strong><small></small></div></div>'+
    choose('paper','纸张配色',[['match','跟随主题'],...lookOptions])+
    choose('art','窗外风景',[['match','跟随主题'],['plain','纯色'],['original','酒馆背景'],...lookOptions])+
    slider('grain','纸纹')+toggle('motion','窗外微景','仅宽屏显示，跟随所选风景')+
    sub('日夜轮换')+segment('auto',[['off','手动'],['system','跟随系统'],['clock','定时']],'自动换色')+
    '<div id="jt2-clock">'+choose('light','日间',looks.filter(t=>!t.dark).map(t=>[t.id,t.title]))+
    choose('dark','夜间',looks.filter(t=>t.dark).map(t=>[t.id,t.title]))+
    '<div id="jt2-times"><label>日间开始<input type="time" data-time="morning"></label><label>夜间开始<input type="time" data-time="evening"></label></div></div>'+
    '<p class="jt2-help">自动轮换在当前浏览器生效。单独指定的纸色或风景优先。选择主题小图可恢复整套配色。</p>'+setBtn('match-theme','恢复主题外观','reset'),
 options:sub('阅读习惯')+
    choose('player','沉浸时的发言',[['show','显示'],['fold','折叠'],['hide','隐藏']])+
    toggle('resume','接续上次阅读')+toggle('readout','阅读进度栏')+
    choose('hand','手机操作侧',[['left','左手'],['right','右手']])+
    sub('自动滚读')+paceSettings+
    btn('auto','自动滚读',icon('auto',16)+'开始滚读','jt2-wide jt2-autobtn')+
    sub('个性化')+
    btn('tools','定制工具栏',icon('settings',17)+'定制工具栏'+icon('right',17),'jt2-navigate')+
    btn('profiles','保存与分享方案',icon('stack',17)+'保存与分享方案'+icon('right',17),'jt2-navigate')+
    '<div class="jt2-note">江汀书房　2.2 · 随心<small>书签、摘录和排版留在此浏览器。手机与电脑可分别设置。</small></div>',
 tools:'<p class="jt2-help">用箭头排序，勾选要常驻的工具。阅读和酒馆入口始终保留。</p><div id="jt2-order"></div>'+
    toggle('dockNative','桌面默认显示酒馆工具')+
    setBtn('reset-tools','恢复工具栏','reset'),
 profiles:sub('我的方案','<span class="jt2-muted" id="jt2-slots"></span>')+
    '<div class="jt2-inputline"><input type="text" id="jt2-scheme-name" maxlength="28" placeholder="为当前搭配起个名字" aria-label="方案名称">'+
    btn('save-profile','保存方案','保存','jt2-filled')+'</div><div id="jt2-schemes"></div>'+
    sub('分享排版')+'<div class="jt2-pair">'+setBtn('export','导出全部','save')+setBtn('import','导入预览','load')+'</div>'+
    '<p class="jt2-help">星标后可在方案首页一键使用。点每套旁的更多可单独导出。导入前可预览，文件不含聊天、书签和字体。</p>',
 entries:'<div class="jt2-overview"><span></span><div></div><small></small></div>'+
    '<div class="jt2-progress"><input type="range" aria-label="跳转阅读进度" id="jt2-progress" min="0" max="1000" step="1">'+
    '<output id="jt2-percent" for="jt2-progress">0%</output></div>'+
    '<div id="jt2-resume" hidden>'+btn('resume','继续上次阅读',icon('pin',16)+'继续上次阅读','jt2-link')+btn('dismiss-resume','忽略进度','忽略','jt2-link')+'</div>'+
    '<div class="jt2-locate"><label>'+icon('search',17)+'<input type="search" id="jt2-query" autocomplete="off" placeholder="搜索章节或输入楼层号" aria-label="搜索或定位"></label>'+
    btn('goto-floor','定位楼层','定位','jt2-link')+'</div>'+
    '<div class="jt2-heading"><strong id="jt2-count"></strong>'+btn('create','新增',icon('plus',16)+'添加','jt2-link')+'</div>'+
    '<div id="jt2-editor" hidden><div class="jt2-inputline"><input id="jt2-item-name" type="text" maxlength="72" placeholder="名称" aria-label="名称">'+
    '<label>#<input id="jt2-item-id" type="number" inputmode="numeric" min="0" aria-label="楼层号"></label></div>'+
    '<div class="jt2-end">'+btn('editor-cancel','取消','取消','jt2-link')+btn('editor-save','保存','保存','jt2-filled')+'</div></div>'+
    '<div id="jt2-index"></div>',
 hub:'<section id="jt2-last" hidden>'+sub('最近的长回复','<small></small>')+
    '<div class="jt2-segment">'+btn('reply-head','从这条回复开头读','从头读')+btn('reply-resume','接着上次的位置阅读','接着读')+btn('reply-tail','跳到最新消息','去末尾')+'</div></section>'+
    '<div id="jt2-mobile-grid"></div>'+sub('消息样式',setBtn('rp','入戏设置','settings'))+modeSwitch+
    sub('阅读节奏')+paceSettings+choose('player','沉浸时的发言',[['show','显示'],['fold','折叠'],['hide','隐藏']])+
    toggle('readout','阅读进度栏')+choose('hand','手机操作侧',[['left','左手'],['right','右手']])
};
export function buildPanel(){
    const panel=make('aside','jt2-panel',
    '<header>'+btn('resize-sheet','调整面板高度','<span></span>','jt2-handle')+'<h2 id="jt2-title" aria-live="polite"></h2>'+btn('undo','撤销方案切换',icon('reset',16)+'撤销','jt2-link','hidden')+setBtn('reset','重置排版','reset')+btn('close','关闭面板',icon('close'),'jt2-icon')+'</header>'+
    '<nav class="jt2-tabs"></nav><div class="jt2-content"></div>'+
    '<div class="jt2-alert" role="status" hidden></div>'+
    '<div id="jt2-confirm" hidden><span></span><div class="jt2-end">'+btn('decline','取消','取消','jt2-link')+btn('confirm','确认','确认','jt2-filled')+'</div></div>'+
    '<footer><small id="jt2-hint"></small>'+btn('done','完成','完成','jt2-filled')+'</footer>'+
    '<nav id="jt2-mobile-nav" aria-label="书房功能"></nav>');
    panel.setAttribute('aria-labelledby','jt2-title');panel.hidden=true;
    return panel;
}
const paneLabel={plans:'阅读设置',reading:'阅读设置',art:'阅读设置',options:'阅读设置',hub:'书房',toc:'剧情目录',marks:'我的书签',profiles:'我的方案',tools:'定制工具栏'};
paneLabel.rp='阅读设置';
export function showPage(panel,name){
    const entries=['toc','marks'].includes(name), settings=['plans','reading','art','rp','options'].includes(name);
    const back=['tools','profiles'].includes(name);
    panel.dataset.page=name;
    const changes=panel.querySelector('.jt2-content');
    changes.innerHTML=pages[entries?'entries':name];changes.scrollTop=0;
    panel.querySelector('header h2').innerHTML=(back?btn('options','返回偏好',icon('left',19),'jt2-icon'):'<i></i>')+paneLabel[name];
    panel.querySelector('[data-jt="reset"]').hidden=name!=='reading';
    const tabs=panel.querySelector('.jt2-tabs');
    const names=settings?['plans','reading','art','rp','options']:entries?['toc','marks']:[];
    tabs.hidden=!names.length;
    tabs.innerHTML=names.map(k=>btn(k,k==='reading'?'排版':k==='art'?'外观':titles[k],k==='reading'?'排版':k==='art'?'外观':titles[k],'','aria-pressed="'+(name===k)+'"')).join('');
    panel.querySelector('#jt2-mobile-nav').innerHTML=['toc','marks','reading','shelf','hub'].map(k=>k==='reading'&&settings?btn('done','完成阅读设置',icon('check',18)+'完成','jt2-mobile-done'):btn(k==='reading'?'plans':k,titles[k],icon(k==='hub'?'settings':k,18)+titles[k],'','aria-pressed="'+((settings||back)?k==='reading':name===k)+'"')).join('');
    panel.querySelector('#jt2-confirm').hidden=true;
}
export function showOrder(parent,prefs){
    const order=prefs.order||defaults;
    const list=[...order,...tools.filter(k=>!order.includes(k))];
    parent.innerHTML=list.map(k=>{
        const i=order.indexOf(k),pinned=['bar','reading'].includes(k);
        return '<div class="jt2-order-row" data-id="'+k+'">'+icon(k,18)+'<span>'+titles[k]+'</span>'+
        btn('up-'+k,'上移'+titles[k],icon('up',16),'jt2-icon',i<=0?'disabled':'')+
        btn('down-'+k,'下移'+titles[k],icon('down',16),'jt2-icon',i<0||i>=order.length-1?'disabled':'')+
        btn('keep-'+k,'常驻'+titles[k],icon('check',14),'jt2-keep','aria-pressed="'+(i>=0)+'" '+(pinned?'disabled':''))+'</div>'
    }).join('');
}
export function renderControls(panel,p,{art,paper,scheme,base,font,narrow,visibleWidth}){
    const page=panel.dataset.page;
    const q=s=>panel.querySelector(s),all=s=>[...panel.querySelectorAll(s)];
    const hasWidth=!narrow&&!document.body.classList.contains('movingUI');
    if(page==='reading'){
        const fontChoice=(p.font==='local'&&!font)?'song':p.font;
        q('[data-row=width]').hidden=!hasWidth;
        q('[data-row=margin]').hidden=hasWidth;
        q('#jt2-width').max=String(Math.max(560,Math.floor(Math.min(1240,innerWidth-216)/10)*10));
        q('#jt2-margin').max=innerWidth<420?'36':'56';
        q('.jt2-fontnote').hidden=!font;
        text('.jt2-fontnote small',font,panel);
        q('.jt2-fontnote small').title=font;
        for(const b of all('[data-look]'))b.setAttribute('aria-pressed',String(b.dataset.look===scheme));
        q('[data-jt=smaller]').disabled=(p.size??base.size)<=14;
        q('[data-jt=bigger]').disabled=(p.size??base.size)>=32;
        for(const b of all('[data-seg=font]'))b.setAttribute('aria-pressed',String(b.dataset.choice===fontChoice));
    }
    if(page==='art'){
        for(const b of all('[data-seg=auto]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.auto));
        q('#jt2-clock').hidden=p.auto==='off';q('#jt2-times').hidden=p.auto!=='clock';
        const sample=q('#jt2-scene');
        const image=look(art);
        sample.style.backgroundImage=image?'url("'+new URL('art/'+art+'L.webp',import.meta.url).href+'")':'none';
        sample.style.backgroundColor=look(paper)?.vars['--jt-page']||'var(--jt-page)';
        text('strong',image?.verse|| (art==='plain'?'素纸':'酒馆背景'),sample);
        text('small',(look(paper)?.title||'原色')+' · '+(image?.title||'无边景'),sample);
        for(const input of all('[data-time]'))if(document.activeElement!==input)input.value=p[input.dataset.time];
    }
    if(page==='tools')showOrder(q('#jt2-order'),p);
    for(const b of all('[data-seg=pace]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.pace));
    text('.jt2-pace-note',p.pace==='manual'?'手动速度 · 选上方档位可随行高调速':'随字号与行距调整 · 拖动滑杆改用固定速度',panel);
    for(const b of all('[data-seg=mode]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.mode));
    for(const select of all('[data-select]'))select.value=p[select.dataset.select];
    for(const toggle of all('[data-toggle]'))toggle.setAttribute('aria-checked',String(Boolean(p[toggle.dataset.toggle]??base[toggle.dataset.toggle])));
    for(const el of all('[data-range]')){
        const k=el.dataset.range, unit=({size:' px',line:' 倍',gap:' 字',letter:' 字',weight:'',speed:' px/s',grain:'%'})[k]??' px';
        setSlider(el,k==='speed'?velocity(p,base):p[k]??base[k],unit);
    }
    const hint=page==='reading'&&hasWidth&&Math.min(p.width??base.width,innerWidth-216)>visibleWidth+2?'收起后显示完整页宽':
        ['toc','marks'].includes(page)?'仅当前聊天 · 本地保存':
        p.auto!=='off'&&page==='reading'?'正在自动切换日夜':'偏好保存在此浏览器';
    text('#jt2-hint',hint,panel)
}
