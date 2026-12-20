/* Local, bounded checks. No extension API, network call, card content, user
   settings, clipboard, request headers or raw stylesheet text in a report. */
const promptRow='.completion_prompt_manager_prompt';
const disabled='.completion_prompt_manager_prompt_disabled';
const title='.completion_prompt_manager_prompt_name';
const inkProps=['color','-webkit-text-fill-color','opacity','background-color','--white30a','--white50a','--jt3-inactive','--jt-sub','--jt-ink','--pm-icon-alpha'];
const panelProps=['display','visibility','opacity','width','height','pointer-events'];
const extPath=/\/extensions\/third-party\/([a-z0-9][a-z0-9_.-]{0,53})\//i;
function extension(url){
    if(!url)return '';
    try{
        const u=new URL(url,location.href);
        if(u.origin!==location.origin)return '';
        return u.pathname.match(extPath)?.[1]||'';
    }catch{return ''}
}
function plausibleOwner(name){
    return /^(?:jiangting-(?:study|reader)(?:[-_.][0-9A-Za-z-]+)?|jiangting)$/i.test(name);
}
function detectCopies(sourceRoot){
    const roots=new Set();
    const own=extension(sourceRoot);
    if(own)roots.add(own);
    for(const script of document.querySelectorAll('script[src][type=module]')){
        if(script.closest('.mes_text,#bg_tabs,template'))continue;
        const name=extension(script.src);
        if(name&&plausibleOwner(name)&&/\/index\.js(?:[?#]|$)/i.test(script.src))roots.add(name);
    }
    return [...roots];
}
function mediaFits(media){
    return !media?.mediaText||matchMedia(media.mediaText).matches;
}
// Only if an actual conflict symptom exists. Matching a rule is evidence of
// overlap, not proof of the cascade winner. Do not expose selectors or paths.
function candidates(elements,props,sourceRoot){
    const affected=new Set();
    for(const el of elements)for(let p=el;p&&p!==document.body&&affected.size<15;p=p.parentElement){
        affected.add(p);
        if(p.id==='completion_prompt_manager')break;
    }
    const labels=new Set(),names=new Set(),self=extension(sourceRoot);
    const applies=s=>props.some(key=>s.getPropertyValue(key)!=='');
    for(const el of elements)if(applies(el.style))labels.add('元素内联样式');
    let budget=12000,partial=false;
    const start=performance.now();
    function matches(list,depth=0){
        if(depth>5)return false;
        for(const rule of list){
            if(--budget<0||(!(budget%64)&&performance.now()-start>45)){partial=true;return false}
            if(rule.media&&!mediaFits(rule.media))continue;
            if(rule.type===12&&!CSS.supports(rule.conditionText))continue;
            if(rule.selectorText&&rule.style&&applies(rule.style)){
                const sel=rule.selectorText;
                if(sel.length>1000||/::|:has\(/.test(sel))continue;
                for(const el of affected)if(el.matches(sel))return true;
            }else if(rule.cssRules&&matches(rule.cssRules,depth+1))return true;
        }
        return false;
    }
    // Loaded third-party sheets first. Never load a stylesheet to inspect it.
    const plans=[];
    for(const sheet of document.styleSheets){
        const node=sheet.ownerNode;
        if(!node||sheet.disabled||node.closest?.('.mes_text,#bg_tabs,template')||node.id==='jt2-colors')continue;
        const name=extension(sheet.href);
        if(sheet.href?.startsWith(sourceRoot)||(self&&name===self))continue;
        if(sheet.href&&!name)continue;
        if(!name&&node.tagName!=='STYLE')continue;
        plans.push({sheet,node,name,priority:name?0:node.id==='custom-style'?2:1});
    }
    for(const {sheet,node,name} of plans.sort((a,b)=>a.priority-b.priority)){
        try{
            if(!mediaFits(sheet.media)||!matches(sheet.cssRules)){
                if(partial)break;
                continue;
            }
            if(name)names.add(name);
            else labels.add(node.id==='custom-style'?'酒馆主题或自定义 CSS':'页面内嵌样式');
        }catch{partial=true}
        if(names.size>=5){partial=true;break}
    }
    // The installed theme itself defines the standard text and background.
    // If we have a more specific source, keep that ordinary base layer out.
    if(names.size||labels.size>1)labels.delete('酒馆主题或自定义 CSS');
    return {sources:[...labels],plugins:[...names],partial};
}
function over(ink,base){
    const a=ink[3]+base[3]*(1-ink[3]);
    if(a===0)return [0,0,0,0];
    const weight=ink[3]/a;
    return [0,1,2].map(i=>ink[i]*weight+base[i]*(1-weight)).concat(a);
}
function luminance(rgb){
    return [0.2126,0.7152,0.0722].reduce((sum,k,i)=>{
        const v=rgb[i]/255;
        return sum+k*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    },0);
}
function contrastMeter(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1;
    const pen=canvas.getContext('2d',{willReadFrequently:true});
    const colors=new Map(),styles=new Map();
    function color(raw){
        if(!colors.has(raw)){
            pen.clearRect(0,0,1,1);
            pen.fillStyle='transparent';pen.fillStyle=raw;pen.fillRect(0,0,1,1);
            const [r,g,b,a]=pen.getImageData(0,0,1,1).data;
            colors.set(raw,[r,g,b,a/255]);
        }
        return colors.get(raw).slice();
    }
    function state(el){
        if(!styles.has(el))styles.set(el,getComputedStyle(el));
        return styles.get(el);
    }
    return el=>{
        if(!pen||!el)return null;
        const s=state(el);
        let fore=color(s.webkitTextFillColor||s.color),back=[0,0,0,0];
        // Include nested translucent surfaces and text opacity, but ignore
        // the closed drawer's own hiding animation. Texture is not sampled.
        for(let p=el;p;p=p.parentElement){
            const css=state(p),base=color(css.backgroundColor);
            fore=over(fore,base);back=over(back,base);
            if(!p.classList.contains('drawer-content')){
                const opacity=Number(css.opacity);
                fore[3]*=opacity;back[3]*=opacity;
            }
            if(p.classList.contains('drawer-content')&&back[3]===1)break;
        }
        if(back[3]<0.99)return null;
        const x=luminance(fore),y=luminance(back);
        return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
    };
}
function prompts(root,sourceRoot,add,quick=false){
    const list=root?.querySelector('#completion_prompt_manager_list');
    if(!list?.querySelector(promptRow)){
        add('skip','提示词可读性','未发现已加载的列表。展开对话补全预设后再检查。');return;
    }
    const measure=contrastMeter(),parts=[],other=[],weak=[],contrast={},icons=[],tokens=[],low=[];
    function check(label,els,min){
        const values=[];
        for(const el of els){
            if(!el)continue;
            const score=measure(el);
            if(score==null)continue;
            values.push(score);
            if(score<min)weak.push(el);
        }
        if(values.length){
            const value=Math.min(...values);
            const key=({'启用':'on','关闭':'off','表头':'heading','计数':'tokens','图标':'icons'})[label];
            contrast[key]=Number(value.toFixed(2));
            if(value<min)low.push(label);
            (key==='on'||key==='off'?parts:other).push(label+' '+value.toFixed(1)+'∶1');
        }
    }
    for(const off of [true,false]){
        const rows=list.querySelectorAll(promptRow+(off?disabled:':not('+disabled+')'));
        const sample=[],count=Math.min(quick?2:6,rows.length);
        for(let i=0;i<count;i++){
            const row=rows[Math.floor(i*(rows.length-1)/Math.max(1,count-1))];
            const name=row.querySelector(title);
            sample.push(name?.querySelector('.prompt-manager-inspect-action,[title]:not(.fa-solid)')||name);
            tokens.push(row.querySelector('.prompt_manager_prompt_tokens'));
            icons.push(...row.querySelectorAll(title+' .fa-solid:not(.prompt-manager-overridden),.prompt-manager-edit-action,.prompt-manager-toggle-action,.prompt-manager-detach-action,.prompt_manager_prompt_controls .fa-ellipsis'));
        }
        check(off?'关闭':'启用',sample,4.5);
    }
    const header=root.querySelector('.completion_prompt_manager_header');
    check('表头',header?[header,...header.querySelectorAll('div,span:not(.fa-solid)')]:[],4.5);
    check('计数',tokens,4.5);
    check('图标',icons,3);
    if(!parts.length){add('skip','提示词可读性','无法可靠估算当前文字与底色。');return}
    const info=weak.length&&!quick?candidates(weak.slice(0,5),inkProps,sourceRoot):{};
    add(weak.length?'warn':'ok','提示词可读性',parts.join('　'),{
        contrast,
        detail:(other.length?other.join('　')+'。':'')+(weak.length?'「'+low.join('、')+'」对比度偏低。建议先关闭额外的预设美化或高亮规则，再检查。':'取抽样最低值，按普通文字 4.5∶1、图标 3∶1 检查。估算不含纹理和滤镜。'),
        ...info
    });
}
function embeds(frameStats,add,night,sourceRoot){
    const s=frameStats();
    if(!s?.seen){add('skip','卡片底色','当前聊天没有可检查的嵌入卡片。');return}
    const warnings=s.mismatch>0;
    const detail=warnings?'透明卡片外层仍有底色差异。到「偏好 → 兼容与性能」试试「智能适配」，也可以检查额外的卡片样式。':
        s.unknown?'部分嵌入页不可读取，若有白底可试「兼容透明」。自带底色的卡片由原作者控制。':
        '保留自带背景和深色声明。检查页面底色与可读取的配色规则，无法判断每个内部组件的颜色。';
    const parts=[s.seen===s.total?s.seen+' 个嵌入页':'抽查 '+s.seen+'/'+s.total+' 个'];
    if(s.matched)parts.push('已适配 '+s.matched+' 个');
    if(!night&&!s.unknown&&!warnings)parts.push('浅色模式保留原样');
    else if(!s.matched&&!s.unknown&&!warnings)parts.push('无需调整');
    if(s.matched&&s.painted+s.author)parts.push('保留原样 '+(s.painted+s.author)+' 个');
    if(s.unknown)parts.push('受限或未加载 '+s.unknown+' 个');
    if(warnings)parts.push('可能不匹配 '+s.mismatch+' 个');
    const info=warnings?candidates(s.affected,['color-scheme','background-color'],sourceRoot):{};
    add(warnings?'warn':s.unknown===s.seen?'skip':'ok','卡片底色',parts.join(' · '),{detail,...info});
}
// At most one small sample when the host drawer opens. The expensive
// stylesheet attribution and card checks only run from the diagnostic dialog.
export function quickCheck(root,sourceRoot,host,version){
    const warnings=[];
    if(host&&getComputedStyle(host).getPropertyValue('--jt3-sheet-version').trim()!==version)warnings.push('书房脚本与样式版本不一致');
    if(detectCopies(sourceRoot).length>1)warnings.push('发现多份书房脚本');
    if(root?.closest('.drawer-content.openDrawer')){
        prompts(root,sourceRoot,level=>{if(level==='warn')warnings.push('提示词对比度偏低')},true);
    }
    return warnings;
}
function engine(){
    const ua=navigator.userAgent;
    const hits=[[/Edg(?:A|iOS)?\/(\d{1,3})/,'Edge'],[/Firefox\/(\d{1,3})/,'Firefox'],
        [/Chrome\/(\d{1,3})/,ua.includes('; wv')?'WebView':'Chromium'],[/Version\/(\d{1,3}).+Safari\//,'Safari']];
    for(const [re,label] of hits){
        const m=ua.match(re);
        if(m)return label+' '+m[1];
    }
    return '未识别';
}
// Keep this out of quickCheck. Geometry and contrast are sampled only while
// the user is reviewing a diagnosis. Reports never include message strings.
function pageFit(id,add){
    const chat=id('chat');
    if(!chat?.clientHeight){add('skip','正文与留白','打开聊天后再测。');return}
    const r=chat.getBoundingClientRect(),view=window.visualViewport;
    if(view&&Math.abs(view.scale-1)>.03){add('skip','正文与留白','页面正处于缩放状态。恢复比例后再测。');return}
    const y=view?.offsetTop||0,bottom=y+(view?.height||innerHeight),issues=[];
    const visible=name=>{
        const e=id(name),b=e?.getBoundingClientRect();
        if(!b?.width||!b.height||e.hidden||getComputedStyle(e).visibility!=='visible')return;
        return b;
    };
    const f=visible('send_form'),bar=visible('jt2-foot');
    const overlap=(a,b)=>a&&b&&Math.min(a.right,b.right)>Math.max(a.left,b.left)+24&&
        Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+5;
    if(overlap(bar,f))issues.push('底栏与其他工具重叠');
    if(f&&f.bottom>bottom+14&&document.activeElement===id('send_textarea'))issues.push('输入区域可能被键盘遮挡');
    if(r.left< -10||r.right>innerWidth+10||r.width<Math.min(240,innerWidth*.65))issues.push('正文列宽或左右位置异常');
    if(document.body.matches('.jt2-focus,.jt33-focus')&&!f){
        const delta=Math.round(Math.max(r.top-y,bottom-r.bottom));
        if(delta>64)issues.push('沉浸边缘留白约 '+delta+' 像素');
    }
    const w=Math.round(r.width),h=Math.round(r.height);
    add(issues.length?'warn':'ok','正文与留白',issues.join(' · ')||'可读区域 '+w+' × '+h+'，未见工具互相遮挡。',{
        detail:issues.length?'先收起键盘和浮窗再检查。外部主题可在「导入与搭配」改用「仅阅读工具」，也可随时切回原来模式。':'按当前窗口与底栏位置测量。浮窗会随输入法、沉浸状态和主题变化。'
    });
    const rows=chat.children;
    let lo=0,hi=rows.length,found=null;
    while(lo<hi){
        const mid=lo+hi>>1;
        if(rows[mid].getBoundingClientRect().bottom<=r.top)lo=mid+1;else hi=mid;
    }
    for(let i=lo;i<Math.min(lo+10,rows.length)&&!found;i++){
        const m=rows[i];
        if(!m.matches('.mes[is_user=false][is_system=false]'))continue;
        if(m.getBoundingClientRect().top>=r.bottom)break;
        const text=m.querySelector(':scope>.mes_block>.mes_text');
        if(!text)continue;
        const ps=text.children;
        let a=0,b=ps.length;
        while(a<b){const j=a+b>>1;if(ps[j].getBoundingClientRect().bottom<=r.top)a=j+1;else b=j}
        for(let j=a;j<Math.min(a+10,ps.length);j++){
            const p=ps[j];
            if(!p.matches('p:not([class],[style],[hidden])')||p.querySelector('button,details,iframe,[class],[hidden],pre,code'))continue;
            const box=p.getBoundingClientRect();
            if(box.height&&box.top<r.bottom&&box.bottom>r.top){found=p;break}
        }
    }
    const ratio=found?contrastMeter()(found):null;
    if(!ratio||!Number.isFinite(ratio)){add('skip','正文对比度','此处没有可测的普通段落，或底色完全透明。');return}
    const weak=ratio<4.5;
    add(weak?'warn':'ok','正文对比度','当前段落约 '+ratio.toFixed(1)+'∶1'+(weak?'，文字和底色偏近。':'。'),{
        detail:'按文字与多层底色估算，未采样背景图片和阴影。'+(weak?'试试「阅读 → 帮我调一调 → 字色太淡」，或在外观中换一张纸。':'')
    });
}

export function inspect({id,status,version,tt,sourceRoot,frames}){
    const connection=status(),state=connection.state;
    const results=[];
    const add=(level,title,summary,extra={})=>results.push({level,title,summary,...extra});
    const check=(label,fn)=>{try{fn()}catch{add('skip',label,'宿主未提供足够的信息，可稍后再查。')}};
    const v=id('version_display')?.textContent.match(/\bSillyTavern\s+(\d{1,3}\.\d{1,3}\.\d{1,4})\b/i)?.[1];
    const env={extension:version,host:tt()?'TauriTavern':'SillyTavern',frontend:v||'未知',browser:engine(),
        viewport:innerWidth+' × '+innerHeight,...state};
    const {active,missing,bad}=connection;
    if(connection.outdated)add('error','组件版本','当前仍在使用旧版阅读脚本。',{detail:'请确认已完整覆盖扩展目录，保留草稿后强制刷新页面。'});
    const panel=id('jt2-host');
    if(version&&panel&&getComputedStyle(panel).getPropertyValue('--jt3-sheet-version').trim()!==version){
        add('error','样式版本','未找到与当前脚本配套的书房样式。',{detail:'请检查 study.css 是否随插件一起更新。保留草稿后，电脑按 Ctrl + F5，手机关闭当前标签再打开。'});
    }
    add(bad?'error':!active||missing>0?'warn':'ok','书房连接',[
        connection.connection||'等待启动',missing>0?'缺 '+missing+' 套主题':missing===0?'主题已齐备':''
    ].filter(Boolean).join(' · '),{detail:bad?'可从酒馆扩展设置点击「重新连接」，若仍失败请核对安装文件。':!active?'在酒馆用户设置选用书房内置主题后再检查。':
        missing>0?'从扩展设置点「补齐主题」，刷新后生效。':'书房和酒馆已连接，主题列表已核对。'});
    check('重复加载',()=>{
        const copies=detectCopies(sourceRoot);
        const duplicate=['jt2-host','jt2-panel','jt2-dock','jt2-return'].some(key=>
            [...document.querySelectorAll('#'+key)].filter(el=>!el.closest('#bg_tabs,.mes_text,template')).length>1);
        if(copies.length>1||duplicate){
            add('warn','重复加载',copies.length>1?'检测到多份书房脚本。':'检测到重复的书房控件。',{
                detail:'请在扩展管理里只启用一份星邪书房，再刷新页面。',plugins:copies});
        }else add('ok','重复加载','未发现重复的书房脚本或控件。');
    });
    if(state?.work){
        const w=state.work;
        add('ok','正文排版耗时',w.batches?'最近一批 '+w.lastMs+' ms · 最慢 '+w.peakMs+' ms':'尚无正文需要排版',
            {detail:'本次连接共处理 '+w.batches+' 批、'+w.scans+' 次楼层扫描，前台定时补位 '+w.fallbacks+' 次。仅统计书房扫描正文的脚本耗时，不含酒馆加载、卡片脚本、布局和绘制。'});
    }
    if(active)check('正文与留白',()=>pageFit(id,add));
    if(active&&['tools','fit'].includes(state?.external)){
        const shown=!!id('jt32-launch')&&!!id('jt2-panel')&&!document.body.classList.contains('jt2-active');
        add(shown?'ok':'warn','阅读工具',shown?'已保留外部主题的聊天布局和配色。':'阅读入口可能未完整挂载，请尝试重新连接。');
    }else if(active){
        check('阅读界面',()=>{
            const bar=document.body.classList;
            const slot=bar.contains('jt2-desk')&&!bar.contains('jt2-native')?'jt2-dock':'jt2-return';
            const el=id(slot),missing=!el||!id('jt2-panel')||!id('jt2-colors');
            if(missing){add('error','阅读界面','阅读控件未挂载完整。请从扩展设置重新连接。');return}
            if(bar.contains('jt2-focus')||bar.contains('jt2-keyboard')||bar.contains('jt3-typing')||bar.contains('jt3-tools-away')){
                add('skip','阅读界面','当前界面会自动让出空间，退出沉浸或收起键盘后再查。');return;
            }
            const css=getComputedStyle(el),rect=el.getBoundingClientRect();
            const hidden=!rect.width||!rect.height||css.visibility==='hidden'||css.opacity==='0'||css.pointerEvents==='none'||
                rect.right<=0||rect.left>=innerWidth||rect.bottom<=0||rect.top>=innerHeight;
            if(hidden)add('warn','阅读界面','阅读入口可能被隐藏或移到了屏幕外。',{detail:'请查看其他侧栏或顶栏美化是否隐藏了书房入口。',...candidates([el],panelProps,sourceRoot)});
            else if(state)add('ok','阅读界面',state.layout+'布局 · '+state.mode+'模式 · '+state.paper+'纸色');
            else add('skip','阅读界面','当前阅读组件未提供布局信息。');
        });
        check('提示词可读性',()=>prompts(id('completion_prompt_manager'),sourceRoot,add));
        check('卡片底色',()=>embeds(frames,add,document.body.classList.contains('jt2-dark'),sourceRoot));
    }else add('skip','阅读界面与配色','书房尚未启用，没有检测正文或卡片。');
    const rank={error:0,warn:1,ok:2,skip:3};
    results.sort((a,b)=>rank[a.level]-rank[b.level]);
    return {at:Date.now(),env,results};
}
