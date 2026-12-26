import {modes,viewFor} from './views.js';

// All controls in this section edit the selected preset. A pinned MEGA
// composer is part of its exit mechanism and cannot be disabled.
export function viewControls({choose,toggle,slider,btn,icon,segment,setBtn},mobile,island,tools){
    const toggleView=(k,...args)=>toggle(k,...args).replace('data-toggle=', 'data-view="'+k+'" data-toggle=');
    const selectView=(k,...args)=>choose(k,...args).replace('data-select=', 'data-view="'+k+'" data-select=');
    const preview='<div class="jt39-preview">'+
        '<div class="jt39-sheet" aria-hidden="true"><i></i><b></b><em></em><span></span><small></small></div>'+
        '<div><strong data-caption></strong><small data-description></small></div></div>';
    return '<details class="jt2-more jt39-views"><summary>'+icon('focus',17)+'沉浸模式<small data-active-view></small>'+icon('down',16)+'</summary>'+
        '<div class="jt39-choices">'+segment('immersion',Object.entries(modes),'默认沉浸模式')+'</div>'+
        preview+'<div class="jt2-pair">'+btn('try-view','体验所选模式',icon('focus',15)+'立即体验','jt2-filled')+
        setBtn('reset-view','恢复本模式','reset')+'</div>'+
        toggle('autoFocus','打开聊天时自动沉浸')+
        (mobile&&!tools?choose('statusBar','系统状态栏',[['page','跟随纸色'],['full','尝试全屏'],['system','保持系统原样']])+
            '<small class="jt2-help" data-status-note></small>':'')+
        '<h4>界面与书写</h4>'+toggleView('top','保留酒馆工具栏')+
        '<section data-classic>'+(!island?selectView('bar','底部阅读栏',[['fixed','常驻'],['auto','自动收起'],['handle','仅留拉手']]):'')+
        toggleView('input','常驻输入框','关闭后点「书写」展开，未发草稿会保留')+
        toggle('quietWrite','发送后收起书写栏')+'</section>'+
        '<section data-mega>'+toggle('hideIme','发送后收起键盘')+slider('opacityMega','输入框底色')+
        '<small class="jt2-help">MEGA 保留输入框与退出箭头。双击正文空白处唤出工具。</small></section>'+
        (!island?toggleView('progress','显示进度线'):'')+toggle('focusMotion','进出沉浸动效')+
        (tools?'':'<h4>正文与故事</h4>'+
        selectView('player','我的发言',[['show','显示'],['fold','折叠'],['hide','隐藏']])+
        toggleView('avatars','保留原有头像')+toggleView('actions','保留消息操作')+
        toggleView('markers','保留页边互动提示','信件、回忆等仍可从本页互动查看')+toggleView('weather','保留环境效果'))+
        '<h4>其他插件</h4>'+toggleView('maskFloat','屏蔽插件悬浮窗','只在本模式生效，各模式共用例外名单')+
        setBtn('exceptions','浮窗管理与例外名单','settings')+'</details>';
}
export function paintView(panel,p){
    const section=panel.querySelector('.jt39-views');
    if(!section)return;
    const find=key=>section.querySelector(key);
    const id=p.immersion,v=viewFor(p),mega=id==='mega';
    find('[data-classic]').hidden=mega;find('[data-mega]').hidden=!mega;
    find('[data-active-view]').textContent=modes[id];
    for(const button of section.querySelectorAll('[data-seg=immersion]'))
        button.setAttribute('aria-pressed',String(button.dataset.choice===id));
    for(const el of section.querySelectorAll('[data-view]')){
        const value=v[el.dataset.view];
        if(el.tagName==='SELECT')el.value=value;
        else el.setAttribute('aria-checked',String(value));
    }
    find('[data-toggle=quietWrite]').closest('.jt2-pref').hidden=v.input;
    const note=find('[data-status-note]');
    if(note)note.textContent=({
        system:'保留浏览器与系统原来的颜色。',
        page:'状态栏配色由浏览器决定。若顶部仍有白条，可尝试全屏。',
        full:'手动进入时请求全屏。自动进入或设备不支持时跟随纸色。'
    })[p.statusBar];
    const preview=find('.jt39-sheet');
    preview.dataset.bar=v.bar;
    for(const k of ['input','top','progress','maskFloat'])preview.toggleAttribute('data-'+k,v[k]);
    find('[data-caption]').textContent=modes[id]+' · 默认';
    const details=[v.top?'保留酒馆栏':'收起酒馆栏',v.input?'常驻输入':'按需书写'];
    if(find('[data-view=bar]')||mega)details.push(({fixed:'常驻底栏',auto:'底栏自动收起',handle:'拉手展开',gesture:'双击唤出工具'})[v.bar]);
    details.push(v.maskFloat?'屏蔽浮窗':'保留浮窗');
    find('[data-description]').textContent=details.join(' · ');
}

// Deliberately index only UI labels. No character names, chat content or drafts.
const index=[
    ['沉浸模式','轻度 深度 MEGA 全屏 隐藏 顶栏 部分 退出','options','.jt39-views summary'],
    ['系统状态栏','全屏 顶部 白条 通知栏 电量 纸色','options','[data-select=statusBar]','mobile'],
    ['插件悬浮窗','浮窗 浮球 管理 例外 白名单 屏蔽','options','[data-view=maskFloat]'],
    ['角色头像','头像 隐藏','options','[data-view=avatars]'],
    ['消息操作','工具 隐藏 按钮','options','[data-view=actions]'],
    ['页边互动提示','隐藏 标记 忆','options','[data-view=markers]'],
    ['保留环境效果','隐藏 天气','options','[data-view=weather]'],
    ['我的发言','玩家 消息 隐藏 折叠','options','[data-view=player]'],
    ['定制工具栏','工具 底部 底栏 快捷 排序 按钮','options','[data-jt=tools]','native'],
    ['底部阅读栏','底部 进度 拉手 收起 自动','options','.jt39-views summary','native'],
    ['保留酒馆工具栏','酒馆栏 顶部 顶栏 收起','options','[data-view=top]'],
    ['常驻输入框','输入框 输入栏 书写 按需','options','[data-view=input]'],
    ['性能模式','卡顿 卡卡 省电 轻量 流畅 效果','options','[data-interface=performance]'],
    ['字号','大小 字号','reading','#jt2-size'],
    ['行距','行高 间距','reading','#jt2-line'],
    ['段距','段落 间距','reading','#jt2-gap'],
    ['字体颜色','字色 色系 屏蔽 过滤 替换 正文 旁白 对白 颜色 分项 取色 精确 色号 对比度 可读性','reading','[data-jt=ink]'],
    ['正文字体','字体 宋体 黑体 导入 本地','reading','[data-seg=font]'],
    ['字距与字重','字体 粗细 对齐 字间距','reading','#jt2-letter'],
    ['对白着色','颜色 对话 分色 引号','reading','[data-toggle=quote]'],
    ['页边阴影','阴影 光影 两边 暗边','art','[data-toggle=pageShade]'],
    ['纸张材质','纹理 浓度 纸面 纯净','art','[data-select=texture]'],
    ['搭配与个人方案','搭配 方案 样式 预设 角色绑定','art','[data-jt=plans]'],
    ['主题与风格','背景 色彩 纸张 配色 皮肤','art','[data-jt=styles]'],
    ['日夜轮换','深色 夜间 日间 定时','art','[data-seg=auto]'],
    ['本页互动','故事 入戏 角色 对白 颜色 物品 忆 呼应 剧情','story','[data-jt=stage]'],
    ['入戏设置','故事 环境 动态 天气 氛围 页边 互动 剧情 平行世界 候选','story','[data-jt=stage-settings]'],
    ['目录','章节 章名 定位','story','[data-jt=toc]'],
    ['书签','摘录 批注','story','[data-jt=marks]'],
    ['故事档案','人物 线索 剧情','story','[data-jt=archive]'],
    ['前情回顾','回顾 剧情','story','[data-jt=recap]'],
    ['阅读足迹','统计 时长 纪念卡','story','[data-jt=metrics]'],
    ['智能整理','智能模式 章名 AI 归档','options','[data-jt=smart-settings]'],
    ['书写工具与草稿','输入框 快捷回复 草稿 常用语','options','[data-select=shortcuts]'],
    ['接续上次阅读','进度 接读 位置','options','[data-toggle=resume]'],
    ['自动滚读','速度 节奏 自动滚动','options','#jt2-speed'],
    ['划词菜单','选中 选择 复制 摘录','options','[data-select=selectionMenu]'],
    ['正文适配','兼容 卡片 正则','options','[data-select=prose]'],
    ['诊断中心','运行 日志 自检','options','[data-jt=diagnose]'],
    ['本地数据管理','空间 容量 清理','options','[data-jt=storage]'],
    ['备份与迁移','导出 数据 还原','options','[data-jt=backup]']
];
export function setupSearch({panel,listen,open,compact}){
    const q=s=>panel.querySelector(s);
    let found=[];
    function render(input){
        const keyword=input.value.trim().toLowerCase(),results=q('#jt39-results');
        if(!results)return;
        results.replaceChildren();results.hidden=!keyword;
        const host=panel.closest('#jt32-tools');
        found=keyword?index.filter(([title,terms,page,selector,device])=>
            (!host||device!=='native')&&(device!=='mobile'||compact.matches||compact.touch)&&
            (title+' '+terms).toLowerCase().includes(keyword)&&
            (page!=='options'||q(selector)&&!q(selector).closest('[hidden]'))).slice(0,7):[];
        if(!keyword)return;
        if(!found.length){results.textContent='没有找到，试试「沉浸」「字体」或「阴影」。';return}
        for(const [i,[title,,page]] of found.entries()){
            const item=document.createElement('button'),hint=document.createElement('small');
            item.type='button';item.dataset.place=String(i);
            hint.textContent=({reading:'阅读',options:'偏好',art:'外观',story:'故事'})[page];
            item.append(title,hint);results.append(item);
        }
    }
    function jump(id){
        const match=found[id];if(!match)return;
        const [,,page,selector]=match;
        if(panel.dataset.page!==page)open(page);
        const input=q('#jt39-find');if(input){input.value='';input.blur();render(input)}
        const entry=q(selector);if(!entry)return;
        for(let parent=entry;parent&&parent!==panel;parent=parent.parentElement)
            if(parent.tagName==='DETAILS')parent.open=true;
        const row=entry.closest('.jt2-pref,.jt2-row,.jt2-segment')||entry;
        requestAnimationFrame(()=>{
            if(!row.isConnected||panel.hidden)return;
            entry.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:'instant'});
            if(document.body.dataset.jtMotion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)row.animate?.([{backgroundColor:'var(--jt2-focus)'},{backgroundColor:'transparent'}],{duration:1350});
        });
    }
    listen(panel,'input',e=>{if(e.target.id==='jt39-find')render(e.target)});
    listen(panel,'click',e=>{
        const hit=e.target.closest('[data-place]');
        if(hit){e.stopPropagation();jump(Number(hit.dataset.place))}
    });
    listen(panel,'keydown',e=>{
        if(e.isComposing||e.target.id!=='jt39-find')return;
        if(e.key==='Enter'){e.preventDefault();jump(0)}
        if(e.key==='Escape'&&e.target.value){
            e.stopImmediatePropagation();e.preventDefault();e.target.value='';render(e.target);
        }
    });
}
