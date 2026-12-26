import {read,write} from './state.js';
import {action,field} from './dialogs.js';
import {node,icon} from './ui.js';

// All navigation uses the reader's real pages. Visiting a lesson never applies
// a paper, changes the mode, downloads artwork or enables a prompt.
function lessons(tools){
    const prefs=tools?'preferences':'options';
    return [
        ['搭配与字号','plans','.jt2-size-step','先试一套搭配，用减号和加号调字号。想留住自己的排版，点「我的方案」。'],
        ['行距与字体','reading','[data-jt=fonts]','「更多字体」能分别调标题、对白和旁白。拿不准字号和间距时，可试「帮我调一调」。'],
        ['十二种特色风格','art','[data-jt=styles]','打开「更多风格」看样张。只下载喜欢的那一套，原来的八种主题和六套搭配都保留。'],
        ['保留原有美化','companion','[data-jt=bridge]','「仅阅读工具」保留当前排版。想调整正文，可在「导入与搭配」中选择「书房排版」。'],
        ['故事与入戏','story','[data-jt=stage]','从这里查看本页物品、角色对白和前文呼应。到「入戏设置」可调整环境与互动。'],
        ['每次回复成为一章','toc','header [data-jt=chapter-settings]','点「章节设置」开启「一回复一章」。智能模式默认勾选 AI 起名，也可以在这里单独开关。'],
        ['留下喜欢的句子','marks','[data-jt=create]','在正文选中文字就能收藏或批注。回到这里可以搜索摘录，也可以点「添加」记下楼层。'],
        ['选择划词菜单',prefs,'[data-select=selectionMenu]','默认用书房菜单，靠近选中的文字。选「同时使用」时，书房菜单移到阅读区下沿，给原生菜单留出空间。'],
        ['随时再看',prefs,'[data-jt=guide]','「书房手册」可以搜功能、重看引导。现在就可以关掉面板，回到上次读到的地方。']
    ].filter(([,page])=>tools?!['plans','reading','art'].includes(page):page!=='companion');
}
function topics(tools){
    const prefs=tools?'preferences':'options';
    return [
        ['brand','入戏与本页互动','从「故事 → 本页互动」打开，目录里也有快捷入口。翻到普通角色正文，光影随页面变化。识别到信件、手机、证件、报纸、圣旨、日记、塔罗牌、照片时，点对应的图展开原文。入戏设置里可以分别关闭，或为本聊天固定环境和时段。','本页互动','stage'],
        ['reply','前文呼应与角色对白','选中文字后点「呼应」或从本页互动进入。先在旧楼层记住一句，再到新楼层关联。相似词语只作线索。角色对白按本聊天保存名字、别名、字体、颜色和特效。','本页互动','stage'],
        ['stack','平行世界与候选对照','在「故事」或「目录」打开候选对照。选择楼层与甲、乙两个候选，可展开相同片段、查看差别并收藏。不会切换酒馆当前的候选。','查看候选','parallel'],
        ['bolt','智能读本页与定制美化','在本聊天开启智能模式后，从本页互动进入。可随整理识别情景。手动读本页、候选分析和定制美化需要额外请求，发送前可查看全文。定制使用已有素材，角色介绍可编辑后再发。','入戏','stage'],
        ['reading','从哪里开始读','打开聊天，手机点「阅读」或顶部书房图标，电脑点侧栏「阅读」。使用别人的美化时，点书房悬浮按钮。进入「外观 → 搭配与个人方案」试试整套排版。','试试搭配','plans'],
        ['bolt','MEGA 沉浸与悬浮窗','点击「沉浸」旁的闪电，直接在底部输入。双击正文空白处临时唤出工具，左箭头退出。轻度、深度和 MEGA 可分别屏蔽插件浮窗。到「偏好 → 沉浸模式 → 浮窗管理与例外名单」勾选要保留的浮窗，也可点选漏掉的浮窗后保存。','沉浸设置',prefs],
        ['bookmark','智能整理与故事档案','在「偏好 → 智能整理」开启智能模式，确认时可取消默认勾选的 AI 智能章名。默认每 5 条新角色回复整理一次，额外消耗 Token。可在「整理设置」分批补录，跳过隐藏楼层。档案分人物、剧情、线索，划选已收录的姓名可查看人物。','整理设置',prefs],
        ['stack','保存和分享方案','在「外观 → 搭配与个人方案 → 我的方案」给当前搭配起名并保存。点方案旁的「… → 分享方案」下载单套文件，发给朋友即可。收到文件后点「导入预览」，可选「仅收藏」保留当前排版。','我的方案','profiles'],
        ['brand','纸张材质','在外观页选择材质，再调纹理浓度。流畅优先会暂停纹理。外部美化请选择书房纸色后再调整。','打开外观',tools?'bridge':'art'],
        ['focus','沉浸、滚读和续读','偏好里可选择轻度、深度或 MEGA。点拉手或正文空白处唤回收起的底栏。手机可选状态栏跟随纸色，或手动进入时尝试全屏。滚读时可以调快慢。打开「接续上次阅读」，长回复读到一半时可从目录接着读。','阅读习惯',prefs],
        ['brand','换风格、字体和行距','「外观 → 更多风格」提供十二种独立风格，按需下载。原配排版随风格切换。「阅读 → 更多字体」还能单独设置标题、对白和旁白。想微调行距和页边，回到阅读页。','更多风格','styles'],
        ['toc','章节与 AI 章名','打开「目录 → 章节设置」，先开「一回复一章」，再按需开「AI 智能章名」，点保存。起名随正常回复生成，无需单独请求。已有标题自动进目录，点铅笔可改名。隐藏楼层仍参与编号。点带「隐」的条目可本地回看正文，不改变隐藏状态。','查看目录','toc'],
        ['marks','划词、摘录和批注','选中正文后点「收藏」或「批注」，在书签中搜索。点「引用」只会填入输入框。想用系统菜单，在阅读偏好里切换「划词菜单」。输入框和卡片按钮保持原样。','我的书签','marks'],
        ['search','找回前文和线索','在目录输入章名或楼层号，第一层是 #0。「查前文」可以搜正文。「前情回顾」帮你接上剧情。想整理人物、地点或线索，在书签打开「故事档案」。','查找章节','toc'],
        ['load','搭配别人的美化','到「扩展设置 → 星邪书房 → 导入与搭配」选择要使用的美化。改动后单独记住这套的适配方式，点恢复通用可取消。「仅阅读工具」保留原排版。「书房排版」可以调整正文。若角色卡自带复杂界面，在正文适配中试「原卡优先」。','导入与搭配','bridge'],
        ['reading','试排与分项字体','在阅读页选择「用当前剧情试排」。带入屏幕上的普通段落，按住对比，应用前不改变正文。更多字体里可分别指定正文、标题、对白和旁白的本地文件。','打开试排',tools?'bridge':'proof'],
        ['stack','本地数据与容量','看本机进度、档案、草稿、字体和风格占用。整理设置能调整每日额外请求上限、自动档案容量和批次。删除前先做私人备份。','本地数据','storage'],
        ['save','备份、换机与故障排查','偏好和阅读记录保存在当前浏览器。换设备前先做私人备份，酒馆聊天另外备份。「我的方案」用于分享外观。遇到显示问题，在偏好里打开「诊断中心」。','备份与迁移','backup']
    ].map(([glyph,title,copy,link,where])=>{
        if(tools&&['plans','profiles','styles'].includes(where)){
            copy+=' 当前为仅阅读工具，切换到书房排版后可用。';link='查看搭配方式';where='bridge';
        }
        if(tools&&where==='toc'&&glyph==='toc')copy+=' 仅阅读工具只更新目录，保留正文原样。';
        return {glyph,title,copy,link,where};
    });
}

export function createGuide({prefs,pop,route,toolsOnly,panel}){
    const key=prefs.scope+'.guide35';
    let invited=!!read(key),card=null,target=null,frame=0,lesson=-1;
    const content=panel.querySelector('.jt2-content');
    const go=page=>route(page,{fromPanel:true});
    function clear(){
        cancelAnimationFrame(frame);
        target?.removeAttribute('data-jt35-guide');
        card?.remove();card=target=null;lesson=-1;
    }
    function welcome(page){
        clear();
        if(invited||!['reading','plans','companion'].includes(page))return;
        invited=true;write(key,true);
        card=node('div','jt35-invite');
        const title=node('strong','','初次来书房？');
        const start=action('带我了解',()=>step(0),'jt35-start');
        const skip=action('直接阅读',()=>{clear();route('close')});
        card.append(title,start,skip);content.prepend(card);
    }
    function step(n){
        clear();
        const list=lessons(toolsOnly());
        if(!list[n]){route('close');return}
        const [title,page,selector,copy]=list[n];
        go(page);
        if(panel.hidden||panel.dataset.page!==page)return;
        target=panel.querySelector(selector);
        if(!target){step(n+1);return}
        lesson=n;target.setAttribute('data-jt35-guide','');
        card=node('section','jt35-lesson');
        card.tabIndex=-1;card.setAttribute('aria-label','新手引导');
        const heading=node('strong','',title),line=node('div','jt35-lesson-head');
        line.append(node('small','',(n+1)+' / '+list.length),heading,action('跳过',clear));
        const controls=node('div','jt35-guide-actions');
        if(n)controls.append(action('上一步',()=>step(n-1)));
        controls.append(action(n===list.length-1?'开始阅读':'下一步',()=>step(n+1),'jt35-start'));
        card.append(line,node('p','',copy),controls);
        const fold=target.closest('details');
        if(fold)fold.open=true;
        const block=target.closest('.jt2-pref')||Array.from(content.children).find(e=>e.contains(target));
        if(block)block.before(card);else content.prepend(card);
        panel.dispatchEvent(new Event('jt3expand'));
        frame=requestAnimationFrame(()=>{
            if(lesson!==n||!card?.isConnected)return;
            content.scrollTop+=card.getBoundingClientRect().top-content.getBoundingClientRect().top-8;
            card.focus({preventScroll:true});
        });
    }
    function manual(){
        clear();
        const origin=panel.dataset.page;
        pop.open('guide','书房手册',(main,end)=>{
            const input=field('搜功能，例如章名、字体、备份','',56);
            input.type='search';input.setAttribute('aria-label','搜索书房手册');
            const empty=node('p','jt35-empty','没有找到，试试「目录」或「风格」。');
            empty.hidden=true;empty.setAttribute('role','status');
            main.append(input,empty);
            const rows=topics(toolsOnly()).map(({glyph,title,copy,link,where})=>{
                const item=node('details','jt35-topic'),head=node('summary');
                head.innerHTML=icon(glyph,17);head.append(node('span','',title));
                const jump=action(link,()=>{pop.close();go(where)},'jt2-link','right');
                item.append(head,node('p','',copy),jump);main.append(item);return item;
            });
            input.addEventListener('input',()=>{
                const word=input.value.trim().toLowerCase();
                for(const el of rows)el.hidden=!el.textContent.toLowerCase().includes(word);
                empty.hidden=rows.some(el=>!el.hidden);
            });
            end.append(action('返回偏好',()=>{pop.close();go(origin)}),
                action('带我了解',()=>{pop.close();step(0)},'jt35-start'));
        });
    }
    return {welcome,manual,clear};
}
