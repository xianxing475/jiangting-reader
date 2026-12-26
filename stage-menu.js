import {node,icon} from './ui.js';
import {action} from './dialogs.js';
import {scenes,times,tones,settingLabels,stylePlate,plate,plateNames} from './stage-data.js';
import {readingPage,isLive,detectScene,sceneText,propActions} from './scene-reading.js';
import {check,select,message,picture} from './stage-dialog.js';
import {openEchoes} from './echoes.js';
import {openCast} from './cast.js';
function hero(env,page){
    const l=env.appearance.get(),id=stylePlate(l.press||l.paper,l.night);
    const cue=env.cueFor(page),s=detectScene(sceneText(page),cue,env.data());
    const el=node('div','jt38-hero'),front=node('div');
    el.dataset.edition=id;
    const mark=node('small','',page?'第 '+page.id+' 层 · '+(cue?'智能标注':'本地识别'):'情景示意 · '+plateNames[id]);
    const couple=[s.time!=='auto'?times[s.time]:'',scenes[s.scene],s.tone!=='plain'?tones[s.tone]:''].filter(Boolean);
    front.append(mark,node('strong','',couple.join(' · ')));
    el.append(picture(plate(id)),front);return el;
}
function settings(env,back){
    const {pop}=env;
    const old=env.options(),draft={...old},reading=env.data();
    const fixed={scene:reading.scene,time:reading.time};
    pop.open('stage-settings','入戏设置',(main,end)=>{
        const status=message(),alive=env.available();
        const section=node('div','jt38-toggles');
        const master=check('启用入戏',draft.enabled,v=>{draft.enabled=v;section.hidden=!v});
        section.hidden=!draft.enabled;main.append(master,section);
        section.append(node('small','jt2-muted','以下开关保存在本机当前账号。关闭入戏保留已经保存的角色、收藏和关联。'));
        for(const [k,name] of Object.entries(settingLabels))section.append(check(name,draft[k],v=>draft[k]=v));
        const strength=node('label','jt37-range'),range=node('input'),out=node('output','',draft.intensity+'%');
        range.type='range';range.min='0';range.max='100';range.step='5';range.value=String(draft.intensity);
        range.oninput=()=>{draft.intensity=+range.value;out.value=range.value+'%'};
        strength.append(node('span','','氛围浓度'),range,out);
        section.append(strength,check('显示动态效果',draft.motion,v=>draft.motion=v),
            check('只保留静态光影',draft.light,v=>draft.light=v),
            node('small','jt2-muted','系统减少动态、关闭界面动效、流畅优先或资源受限时会减少或暂停动画。仅阅读工具与原卡优先保留原页面。'));
        if(alive){
            section.append(node('h3','','只对本聊天生效'),
                select('环境',fixed.scene,scenes,v=>fixed.scene=v),select('时段',fixed.time,times,v=>fixed.time=v),
                node('small','jt2-muted','固定后回看历史也会保持同一环境。改回「跟随」可恢复剧情识别。'));
            if(reading.cues.length){
                const clear=action('移除手动确认的智能标注（'+reading.cues.length+'）',()=>{
                    if(!clear.dataset.armed){clear.dataset.armed='1';clear.textContent='确认移除本篇全部手动标注';return}
                    if(env.store({cues:[]})){clear.remove();status.textContent='已移除。随档案生成的标注仍由整理设置管理。'}
                });
                section.append(clear);
            }
        }
        main.append(status);
        const cancel=action('返回',back);
        end.append(cancel,action('保存设置',()=>{
            const change=alive&&(reading.scene!==fixed.scene||reading.time!==fixed.time);
            if(!env.saveOptions(draft)){status.textContent='本机空间不足，没有保存。';return}
            if(change&&!env.store(fixed)){
                env.saveOptions(old);status.textContent='本篇无法写入，已尝试恢复原开关。';return;
            }
            back();
        },'jt2-filled'));
        return master.querySelector('input');
    });
}
export async function stageMenu(env,route,arg,origin,valid){
    const {pop,notify}=env;
    const back=()=>{if(valid())hub()};
    function fixedPage(){
        if(isLive(origin))return origin;
        const page=readingPage(env.chat);
        if(page)origin=page;
        return page;
    }
    async function launch(name,input){
        if(!valid())return;
        const opt=env.options();
        if(name==='settings'||!opt.enabled){settings(env,back);return}
        const page=fixedPage();
        try{
            if(name==='item'&&opt.objects){
                const {openArtifact}=await import('./artifacts.js');
                if(valid())openArtifact(env,input,back);
            }else if(name==='echo'&&opt.echoes&&page){
                const selected=page.visible?.find(v=>v.id===input?.at)||page;
                const text=selected.id===input?.at&&selected.text.includes(input?.quote)?input.quote:'';
                if(input?.quote&&!text){notify('这段选词已超出当前普通正文，请重新选择。');return}
                openEchoes(env,selected,text,back);
            }else if(name==='cast'&&opt.dialogue&&env.available())openCast(env,page,back);
            else if(name==='parallel'&&!env.available()){
                notify('请先打开一段聊天，再查看候选。');
            }else if(name==='parallel'&&opt.compare){
                const {openParallel}=await import('./parallel.js');
                if(valid())openParallel(env,page?.id,back);
            }else if(name==='direct'&&env.smart()&&page){
                const {directPage}=await import('./direction.js');
                if(valid())directPage(env,page,back);
            }else if(name==='tailor'&&env.smart()&&!env.toolsOnly()){
                const {design}=await import('./tailor.js');
                if(valid())design(env,back);
            }else if(name==='hub')hub();
            else settings(env,back);
        }catch{
            if(valid())notify('暂时打不开这项功能，请关闭后重试。');
        }
    }
    function hub(){
        if(!valid())return;
        const opt=env.options(),page=fixedPage(),ready=env.available(),layout=env.appearance.get();
        const art=env.objects(page);
        if(page&&opt.enabled&&opt.echoes)env.finder.ensure(page.id);
        pop.open('stage-hub','入戏',(main,end,dispose)=>{
            let timer,closed=false;
            dispose(()=>{closed=true;clearTimeout(timer)});
            const adjust=action('入戏设置',()=>launch('settings'));
            const exit=action('继续阅读',pop.close,'jt2-filled');
            end.append(adjust,exit);
            if(!opt.enabled){
                main.append(node('p','jt2-muted','目前已关闭。重新开启后可继续用本机保存的设置。'));
                return adjust;
            }
            main.append(hero(env,page));
            if(!opt.weather)main.append(node('small','jt2-muted','动态环境已关闭，上方仅显示情景预览。'));
            if(!ready)main.append(node('p','jt2-muted','打开一段聊天后可以识别情景、道具和对白。'));
            else if(!page)main.append(node('p','jt2-muted','当前屏幕没有可用的普通角色正文。可回到正文或查看候选。'));
            if(env.toolsOnly()||env.prefs.get().prose==='card')
                main.append(node('small','jt2-muted','当前保留原美化。页边光影、角色着色和提示标记不覆盖聊天，可在此查看内容。'));
            else if((layout.lite||env.quiet())&&opt.weather)main.append(node('small','jt2-muted','当前使用静态氛围。'));
            if(art.length){
                const rack=node('div','jt38-objects');
                for(const item of art){
                    const b=node('button','jt38-object');b.type='button';
                    b.append(picture(plate(item.type)),node('span','',propActions[item.type]));
                    b.setAttribute('aria-label','第 '+item.id+' 层 · '+propActions[item.type]);
                    b.onclick=()=>launch('item',item);rack.append(b);
                }
                main.append(node('h3','','本页物品'),rack);
            }
            const list=node('div','jt38-choices');
            const add=(glyph,title,detail,target)=>{
                const b=node('button','jt38-option');b.type='button';
                const words=node('span'),hint=node('small','',detail),symbol=node('i');
                symbol.innerHTML=icon(glyph,19);words.append(node('strong','',title),hint);
                b.append(symbol,words);b.onclick=()=>launch(target);list.append(b);return hint;
            };
            if(opt.echoes&&page){
                const hint=add('reply','前文呼应','记住一句，稍后再关联','echo');
                const count=()=>{
                    if(closed)return;
                    if(env.finder.busy()){hint.textContent='本地查找中…';timer=setTimeout(count,200);return}
                    const n=env.finder.lookup(page,env.data(),env.cueFor(page),false).matches.length;
                    hint.textContent=n?'本页有 '+n+' 处呼应':'记住一句，稍后再关联';
                };
                count();
            }
            if(opt.dialogue&&ready)add('edit','角色对白',env.data().cast.length+' 位自定人物','cast');
            if(opt.compare&&ready)add('stack','平行世界','对照回复与收藏','parallel');
            if(list.childElementCount)main.append(list);
            if(env.smart()){
                const smart=node('div','jt38-buttons');
                if(page&&[opt.weather,opt.objects,opt.echoes,opt.dialogue].some(Boolean))
                    smart.append(action('智能读这一页',()=>launch('direct'),'jt2-chipbtn'));
                if(!env.toolsOnly())smart.append(action('定制美化',()=>launch('tailor'),'jt2-chipbtn'));
                if(smart.childElementCount)main.append(node('h3','','智能模式 · 发送前确认'),smart);
            }else if(ready){
                main.append(node('small','jt2-muted','普通模式 · 仅本地识别。需要智能标注或定制美化时，在「偏好 → 智能整理」中为本聊天开启智能模式。'));
            }
            return exit;
        });
    }
    if(!env.options().enabled||route==='stage-settings'){settings(env,back);return}
    if(route==='parallel')await launch('parallel');
    else if(route==='object38'&&arg?.item)await launch('item',arg.item);
    else if(route==='echo38')await launch('echo',arg);
    else if(route==='tailor')await launch('tailor');
    else hub();
}
