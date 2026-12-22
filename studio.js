import {division,cleanNote} from './chapter-prompt.js';
import {bookKey,ctx,generating,byId} from './state.js';
import {initial,replies,cleanMemory,validBatches,collected,identity,promptFor,parseResult} from './memory.js';
import {action} from './dialogs.js';
import {node} from './ui.js';

const sections={person:'人物与关系',event:'剧情时间线',clue:'线索与揭晓',recap:'前情回顾'};
export function createStudio({prefs,enabled,on,listen,journal,pop,notify,panels,route,recall}){
    const book=()=>journal.state().book, key=()=>bookKey(prefs.scope,ctx());
    const settings=()=>book().intelligence||initial();
    let task=null,timer=0,epoch=0,deferred=false,notice='',refresh=null,started=false,stopped=false;
    const ready=()=>enabled()&&key()&&journal.state().available&&!journal.state().busy;
    function seenThrough(){
        const pos=journal.anchor()||journal.state().position;
        return pos.end||pos.ratio>=.999?ctx().chat.length-1:pos.id-1;
    }
    function view(){
        const state=settings(),rows=state.batches.length?replies(ctx().chat):[];
        const through=seenThrough(),live=validBatches(state,rows);
        const positions=new Map(rows.map(r=>[r.source,r.id]));
        const read=live.filter(b=>positions.get(b.ids.at(-1))<=through);
        const latest=read.at(-1);
        return {state,records:collected(state,rows,book().archive,through),
            latest:latest?positions.get(latest.ids.at(-1)):null,
            summaries:read.filter(b=>b.summary).slice(-3).map(b=>({text:b.summary,id:positions.get(b.ids.at(-1))})),
            hidden:read.length<live.length};
    }
    function save(state,chapters){
        const target=book(),old=target.intelligence;
        target.intelligence=state;
        // configureChapters persists the same book, including intelligence.
        // Roll both changes back together if storage fails.
        if(!(chapters?journal.configureChapters(chapters):journal.flush(true))){
            target.intelligence=old;return false;
        }
        return true;
    }
    function publish(s){
        notice=s;
        if(panels.page())paint(panels.panel);
        refresh?.();
        const hint=pop.box.querySelector('[data-studio-info]');
        if(hint)hint.textContent=status();
    }
    function reset(){clearTimeout(timer);epoch++;deferred=false;notice='';refresh=null;started=stopped=false}
    const status=()=>task?.key===key()?'正在整理…':notice||(settings().paused?'自动整理已暂停，请手动重试':'每 '+settings().every+' 条角色回复整理一次');
    function paint(panel){
        const box=panel.querySelector('.jt36-mode');if(!box)return;
        const state=settings();
        for(const el of box.querySelectorAll('button:not([data-jt=smart-settings])')){
            el.setAttribute('aria-pressed',String(state.enabled===(el.dataset.jt==='smart')));
            el.disabled=!journal.state().available;
        }
        box.querySelector('[data-mode-info]').textContent=!journal.state().available?'进入聊天后可单独设置。':
            state.enabled?'当前聊天 · '+status()+' · 消耗额外 Token':'手动记档，本地回顾。AI 章名沿用章节设置。';
    }
    function choose(id){
        if(!ready()){notify('先打开聊天，等正文加载完毕。');return}
        if(id==='smart-settings'){advanced();return}
        const src=settings(),next=id==='smart';
        if(src.enabled===next)return;
        const titles=division(book().division);
        if(!next){
            const release=titles.smartLinked?{...titles,ai:false}:null;
            if(!save({...src,enabled:false},release))return;
            reset();paint(panels.panel);notify('已停止自动整理，保留已有档案。');return;
        }
        const target=book();
        pop.open('consent','为本段聊天开启智能模式？',(main,end)=>{
            main.append(node('p','','每 '+src.every+' 条新角色回复整理一次。自动记录人物、剧情、线索和前情。'),
                node('p','jt2-muted','将新回复节选、相邻发言和必要的自动档案发给当前酒馆模型，额外消耗 Token。跳过隐藏楼层。旧剧情须手动补录。'));
            const naming=node('input');naming.type='checkbox';naming.dataset.smartTitles='';
            naming.checked=!titles.declined;
            if(titles.ai){
                main.append(node('small','jt2-muted','本聊天已单独开启 AI 智能章名，沿用当前设置。'));
            }else{
                const opt=node('label','jt34-check');
                opt.append(naming,'同时开启一回复一章和 AI 智能章名');
                main.append(opt,node('small','jt2-muted','新回复会附带起名提示，标题随回复保存，不另调模型。可在目录的章节设置中关闭。'));
                if(titles.voice==='custom'&&cleanNote(titles.note))
                    main.append(node('small','jt2-muted','沿用你保存的自定义起名要求。'));
            }
            const back=()=>{pop.close();route(byId('jt32-tools')?.dataset.mode==='tools'?'preferences':'options',{fromPanel:true})};
            const cancel=action('取消',back);
            end.append(cancel,action('开启智能模式',()=>{
                if(book()!==target||!ready()||generating())return;
                const chapters=titles.ai?null:naming.checked?
                    {...titles,enabled:true,ai:true,smartLinked:true,voice:titles.voice==='custom'&&!cleanNote(titles.note)?'auto':titles.voice}:
                    {...titles,declined:true};
                if(!save({...src,enabled:true,paused:false,start:ctx().chat.length},chapters))return;
                reset();back();
            },'jt2-filled'));
            return cancel;
        });
    }
    function advanced(){
        const st=settings(),draft=cleanMemory(st),owner=book();
        pop.open('studio','智能整理',(main,end)=>{
            const info=node('p','jt2-muted',st.enabled?status():'普通模式下不会发起整理请求。');
            info.dataset.studioInfo='';
            const rate=node('select');
            for(const [v,t] of [[8,'节省 · 8 条'],[5,'均衡 · 5 条'],[2,'细致 · 2 条']])rate.add(new Option(t,v));
            rate.value=String(st.every);rate.setAttribute('aria-label','整理频率');
            const line=node('label','jt35-choice','整理频率');line.append(rate);
            main.append(info,line,node('small','jt2-muted','API 跟随酒馆当前连接，按角色回复数计。'));
            for(const [k,title] of Object.entries(sections)){
                const label=node('label','jt34-check'),box=node('input');
                box.type='checkbox';box.checked=draft.sections[k];box.onchange=()=>draft.sections[k]=box.checked;
                label.append(box,title);main.append(label);
            }
            main.append(node('p','jt2-muted','本聊天累计发起 '+st.calls+' 次，传入约 '+st.chars+' 字符，返回约 '+st.outputs+' 字符。实际 Token 以服务商为准。'+(st.last?' 最近一次 '+new Date(st.last).toLocaleString():'')));
            function commit(){
                if(!ready()||owner!==book())return false;
                if(!Object.values(draft.sections).some(Boolean)){info.textContent='至少保留一项内容。';return false}
                return save({...settings(),every:+rate.value,sections:{...draft.sections}});
            }
            const update=action('整理新回复',()=>{if(commit())confirmRun(false)});
            const history=action('补录历史剧情',()=>{if(commit())confirmRun(true)});
            history.disabled=update.disabled=!st.enabled||!!task;
            main.append(update,history,node('p','jt2-muted','每次补录一批，跳过对模型隐藏的楼层。切换候选或修改原文后，不匹配的自动档案会隐藏。'));
            if(st.enabled&&st.paused)main.append(action('恢复自动整理',()=>{
                if(commit()&&save({...settings(),paused:false})){notice='';pop.close();notify('下次回复时继续自动整理。')}
            }));
            end.append(action('故事档案',()=>route('archive')),action('保存',()=>{if(commit()){pop.close();notify('整理设置已保存。')}},'jt2-filled'));
        });
    }
    function batch(history,automatic=false){
        const state=settings(),rows=replies(ctx().chat),valid=validBatches(state,rows);
        const used=new Set(valid.flatMap(b=>b.ids)),slice=[];
        for(const r of rows){
            if(r.hidden||(!history&&r.id<state.start))continue;
            if(used.has(r.source)){
                if(slice.length&&!automatic)break;
                // A changed older candidate can leave a partial gap before a complete batch.
                // Do not let it block newly completed batches or resend unrelated replies.
                slice.length=0;continue;
            }
            slice.push(r);if(slice.length===state.every)break;
        }
        return {state,rows,slice};
    }
    function confirmRun(history){
        if(!settings().enabled||!ready()){choose('smart-settings');return}
        const {slice}=batch(history),owner=book();
        pop.open('one-batch',history?'补录历史剧情':'整理新回复',(main,end)=>{
            const info=node('p','',slice.length?'本批 '+slice.length+' 条角色回复，楼层 #'+slice[0].id+' 至 #'+slice.at(-1).id+'。使用酒馆当前模型，额外请求一次。':'没有尚未整理的回复。');
            main.append(info);
            const back=action('返回',advanced);end.append(back);
            if(slice.length)end.append(action('开始整理',()=>{
                if(owner!==book()||!settings().enabled)return;
                const pending=batch(history);
                if(slice.length!==pending.slice.length||slice.some((r,i)=>r.source!==pending.slice[i].source||r.id!==pending.slice[i].id||r.privateTurn!==pending.slice[i].privateTurn)){info.textContent='剧情已变动，请返回重选。';return}
                route('archive');void processBatch(pending);
            },'jt2-filled'));
            return back;
        });
    }
    async function processBatch({state,rows,slice}){
        const c=ctx();
        if(state.batches.length>=125){publish('自动档案已满，已暂停');return}
        if(!ready()||!state.enabled||!slice.length||task||generating()){publish('酒馆正忙，稍后可手动整理');return}
        if(!c.generateRaw||c.onlineStatus==='no_connection'){publish('请连接酒馆模型后再整理');return}
        if(slice.some(r=>r.msg.is_system))return;
        const previous=collected(state,rows,book().archive,slice[0].id-1,true)
            .filter(r=>r.topic!=='event').slice(-12).map(r=>[r.title,r.note.slice(0,66),r.done]);
        const prompt=promptFor(slice,state,previous);
        const id=key(),owner=book(),serial=epoch;
        const valid=()=>ready()&&serial===epoch&&id===key()&&owner===book()&&settings().enabled;
        if(!save({...state,calls:state.calls+1,last:Date.now(),chars:state.chars+prompt.length}))return;
        const own=task={key:id};
        publish('');
        let message='整理未完成，可稍后手动重试';
        try{
            const raw=await c.generateRaw({prompt,trimNames:false});
            if(!valid())return;
            // A batch can span excluded turns. Record those gaps so that
            // revealing the turns later does not invalidate the batch.
            const first=rows.indexOf(slice[0]);
            const spacing=slice.map(r=>rows.indexOf(r,first)-first);
            const span=spacing.at(-1)+1;
            const live=replies(ctx().chat,slice[0].id,span);
            if(live.length!==span||slice.some((r,i)=>r.source!==live[spacing[i]].source)){
                message='原回复已变化，本次结果未写入';return;
            }
            const current=settings();
            const next={...current,outputs:current.outputs+String(raw||'').length};
            let result;
            try{result=parseResult(raw,slice,state)}catch{
                save({...next,paused:true});message='返回格式有误，自动整理已暂停，请手动重试';return;
            }
            next.paused=false;
            // Retain other candidate histories, including when the active swipe changes back.
            if(current.batches.length>=125){message='自动档案已满，已停止新增';return}
            if(span!==slice.length)result.spacing=spacing;
            next.batches=[...current.batches,result];
            if(save(next))message='已整理 '+slice.length+' 条回复';
        }catch{
            // Never echo provider errors. A failed request must not cause repeated charges.
            if(valid()){
                save({...settings(),paused:true});
                message='整理失败，已暂停，请检查连接后手动重试';
            }
        }
        finally{
            if(task===own)task=null;
            if(valid())publish(message);
            resume();
        }
    }
    function auto(){
        deferred=false;
        if(!enabled()||!settings().enabled||settings().paused||stopped)return;
        if(document.hidden||task){deferred=true;return}
        if(!ready()||generating())return;
        if(settings().batches.length>=125){publish('自动档案已满，已暂停');return}
        const pending=batch(false,true);
        if(pending.slice.length>=pending.state.every)void processBatch(pending);
    }
    function resume(){
        if(!deferred||document.hidden||task||started||stopped)return;
        clearTimeout(timer);timer=setTimeout(auto,700);
    }
    listen(document,'visibilitychange',resume);
    on('GENERATION_STARTED',(type,opts,dry)=>{
        if(dry||!enabled()||['quiet','impersonate'].includes(type))return;
        clearTimeout(timer);deferred=false;started=true;stopped=false;
    });
    on('GENERATION_STOPPED',()=>{stopped=true;started=deferred=false;clearTimeout(timer)});
    on('GENERATION_ENDED',()=>{
        if(!started||stopped||!enabled())return;
        started=false;clearTimeout(timer);
        if(settings().enabled)timer=setTimeout(auto,1700);
    });
    for(const name of ['MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_SWIPE_DELETED'])on(name,()=>{
        if(!enabled())return;
        notice='';refresh?.();
    });
    function recap(){
        if(!ready()||!settings().enabled||!settings().sections.recap)return false;
        const entries=view().summaries;
        if(!entries.length)return false;
        pop.open('summary','前情回顾',(main,end)=>{
            main.append(node('small','jt2-muted','已读剧情 · AI 整理，依据原文核对'));
            for(const {text,id} of entries){
                const section=node('article','jt34-scene');
                section.append(node('p','',text),action('至 #'+id+' · 原文',()=>recall.visit(id,{})));main.append(section);
            }
            end.append(action('故事档案',()=>route('archive')),action('继续阅读',pop.close,'jt2-filled'));
        });
        return true;
    }
    function removeAuto(r){
        const state=settings(),id=identity(r);
        if(!save({...state,blocked:[...new Set([...state.blocked,id])].slice(-1000)}))return;
        return ()=>save({...settings(),blocked:settings().blocked.filter(v=>v!==id)});
    }
    return {view,status,reset,paint,choose,advanced,recap,removeAuto,subscribe(fn){refresh=fn;return ()=>{if(refresh===fn)refresh=null}}};
}
