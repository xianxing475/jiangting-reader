import {sizes,daily,reserve,received,quotaSummary} from './usage.js';
import {division,cleanNote} from './chapter-prompt.js';
import {bookKey,ctx,generating,byId,read} from './state.js';
import {initial,replies,cleanMemory,validBatches,collected,identity,promptFor,parseResult} from './memory.js';
import {action} from './dialogs.js';
import {node} from './ui.js';
import {readThrough} from './position.js';

const sections={person:'人物与关系',event:'剧情时间线',clue:'线索与揭晓',recap:'前情回顾'};
export function createStudio({prefs,enabled,on,listen,journal,pop,notify,panels,route,recall}){
    const book=()=>journal.state().book, key=()=>bookKey(prefs.scope,ctx());
    const settings=()=>book().intelligence||initial();
    let cueCache=null;
    function invalidate(){cueCache=null}
    function hints(){
        const st=settings();
        if(!ready()||!st.enabled||!st.enrich||!st.batches.length)return [];
        const through=seenThrough();
        if(cueCache?.state===st&&cueCache.through===through)return cueCache.data;
        if(cueCache?.state!==st){
            const rows=replies(ctx().chat),links=new Map(rows.map(r=>[r.source,r]));
            const groups=[];
            for(const b of validBatches(st,rows)){
                if(!b.cues?.length||b.ids.some(id=>links.get(id).privateTurn))continue;
                groups.push({through:links.get(b.ids.at(-1)).id,cues:b.cues});
            }
            cueCache={state:st,groups};
        }
        const data=[];
        for(const group of cueCache.groups){
            if(group.through>through)break;
            data.push(...group.cues);
        }
        Object.assign(cueCache,{through,data});
        return data;
    }
    let task=null,timer=0,epoch=0,deferred=false,notice='',refresh=null,started=false,stopped=false;
    const ready=()=>enabled()&&key()&&key()===journal.state().key&&journal.state().available&&!journal.state().busy;
    function seenThrough(){
        const pos=journal.anchor()||journal.state().position;
        return readThrough(pos,ctx().chat.length);
    }
    function view(){
        const state=settings(),rows=state.batches.length?replies(ctx().chat):[];
        const through=seenThrough(),live=validBatches(state,rows);
        const positions=new Map(rows.map(r=>[r.source,r.id]));
        const read=live.filter(b=>positions.get(b.ids.at(-1))<=through);
        const latest=read.at(-1);
        return {state,records:collected(state,rows,book().archive,through,false,live),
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
    function reset(){invalidate();clearTimeout(timer);epoch++;deferred=false;notice='';refresh=null;started=stopped=false}
    function status(){
        const st=settings();
        if(task?.key===key())return '正在整理…';
        if(notice)return notice;
        if(st.paused)return '自动整理已暂停，请手动恢复';
        if(st.batches.length>=st.capacity)return '档案已满，点整理设置调整容量';
        if(daily(st).full)return '今天的额外请求已达上限';
        return st.manualOnly?'仅手动整理':'每 '+st.every+' 条角色回复整理一次';
    }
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
            main.append(node('p','',(src.manualOnly?'只在手动操作时整理。':'每 '+src.every+' 条新角色回复整理一次。')+'记录人物、剧情、线索和前情。'),
                node('p','jt2-muted','将新回复节选、相邻发言和必要的自动档案发给当前酒馆模型，额外消耗 Token。跳过隐藏楼层。旧剧情须手动补录。'));
            const rich=node('input');rich.type='checkbox';
            rich.checked=src.enrich===true||!book().intelligence;
            const line=node('label','jt34-check');
            line.append(rich,'整理时一起识别场景、道具和说话人');
            main.append(line,node('small','jt2-muted','随整理请求一并处理，可能增加字数。智能读本页、路线比较和定制搭配需另外确认。'));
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
                if(!save({...src,enrich:rich.checked,enabled:true,paused:false,start:ctx().chat.length},chapters))return;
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
            for(const [v,t] of [[8,'节省 · 8 条'],[5,'均衡 · 5 条'],[2,'细致 · 2 条'],[0,'仅手动整理']])rate.add(new Option(t,v));
            rate.value=String(st.manualOnly?0:st.every);rate.setAttribute('aria-label','整理频率');
            const line=node('label','jt35-choice','整理频率');line.append(rate);
            main.append(info,line,node('small','jt2-muted','API 跟随酒馆当前连接，按角色回复数计。'));
            for(const [k,title] of Object.entries(sections)){
                const label=node('label','jt34-check'),box=node('input');
                box.type='checkbox';box.checked=draft.sections[k];box.onchange=()=>draft.sections[k]=box.checked;
                label.append(box,title);main.append(label);
            }
            const rich=node('input');rich.type='checkbox';rich.checked=!!st.enrich;
            const richLabel=node('label','jt34-check');
            richLabel.append(rich,'随整理识别场景、道具和说话人');
            main.append(richLabel,node('small','jt2-muted','沿用同一次整理请求。未开启时按本地规则识别。'));
            const cap=node('select');
            for(const n of sizes){
                const item=new Option(n+' 批',String(n));
                item.disabled=n<st.batches.length;cap.add(item);
            }
            cap.value=String(st.capacity);
            const limit=node('input');limit.type='number';limit.min=0;limit.max=500;limit.step=1;
            limit.value=String(st.dailyLimit);
            const capLabel=node('label','jt35-choice','已存 '+st.batches.length+' 批，容量');
            const dailyLabel=node('label','jt35-choice','每日额外请求上限');
            capLabel.append(cap);dailyLabel.append(limit);
            main.append(capLabel,dailyLabel,node('small','jt2-muted','每段聊天单独计算，0 为不限，最多 500。容量不够时会停止新增，保留原记录。'),
                node('p','jt2-muted',quotaSummary(st)+(st.last?' 最近一次 '+new Date(st.last).toLocaleString():'')));
            if(st.batches.length){
                const manage=action('管理自动档案',manageBatches);
                manage.disabled=!!task;main.append(manage);
            }
            function commit(){
                if(!ready()||owner!==book())return false;
                if(!Object.values(draft.sections).some(Boolean)){info.textContent='至少保留一项内容。';return false}
                if(task){info.textContent='请等当前请求结束。';return false}
                if(!limit.value.trim()||!Number.isInteger(limit.valueAsNumber)||+limit.value<0||+limit.value>500){
                    info.textContent='每日上限请填写 0 至 500 的整数。';return false;
                }
                if(+cap.value<settings().batches.length){info.textContent='请先增加容量。';return false}
                const ok=save({...settings(),every:+rate.value||st.every,manualOnly:+rate.value===0,enrich:rich.checked,
                    dailyLimit:+limit.value,capacity:+cap.value,sections:{...draft.sections}});
                if(ok)notice='';
                return ok;
            }
            const update=action('整理新回复',()=>{if(commit())confirmRun(false)});
            const history=action('补录历史剧情',()=>{if(commit())confirmRun(true)});
            history.disabled=update.disabled=!st.enabled||!!task;
            main.append(update,history,node('p','jt2-muted','每次补录一批，跳过对模型隐藏的楼层。切换候选或修改原文后，不匹配的自动档案会隐藏。'));
            if(st.enabled&&st.paused&&!task)main.append(action('恢复自动整理',()=>{
                if(commit()&&save({...settings(),paused:false})){notice='';pop.close();notify('下次回复时继续自动整理。')}
            }));
            end.append(action('故事档案',()=>route('archive')),action('保存',()=>{if(commit()){pop.close();notify('整理设置已保存。')}},'jt2-filled'));
        });
    }
    function manageBatches(){
        if(!ready()||task)return;
        const owner=book(),st=settings(),rows=replies(ctx().chat);
        const current=new Set(validBatches(st,rows).map(b=>b.date));
        const choices=st.batches.map((b,i)=>({b,i})).reverse();
        pop.open('batches','自动档案管理',(main,end)=>{
            main.append(node('p','jt2-muted','仅按批次与日期列出，正文不会发送。旧候选切回后可能重新匹配。删除后如需补录会消耗额外 Token，建议先做私人备份。'));
            let shown=0;
            const list=node('div','jt37-batches'),more=action('再看 30 批',render);
            const selected=new Set(),info=node('small','jt2-muted');
            const remove=action('删除所选',()=>{
                if(!ready()||task||book()!==owner||settings()!==st||!selected.size)return;
                if(!remove.dataset.armed){
                    remove.dataset.armed='1';remove.textContent='确认删除 '+selected.size+' 批';return;
                }
                // Never automatically refill a hole made by a deliberate deletion.
                const next={...st,batches:st.batches.filter((b,i)=>!selected.has(i)),paused:true};
                if(!save(next)){info.textContent='没有保存，原记录已保留。';return}
                notice='已删除所选批次，自动整理已暂停';advanced();
            });
            function reset(){
                delete remove.dataset.armed;remove.disabled=!selected.size;
                remove.textContent='删除所选';info.textContent='已选 '+selected.size+' 批。删除会暂停自动整理，不影响手记。';
            }
            function render(){
                const until=Math.min(choices.length,shown+30);
                for(;shown<until;shown++){
                    const {b,i}=choices[shown],line=node('label','jt34-check'),box=node('input');
                    box.type='checkbox';
                    box.onchange=()=>{if(box.checked)selected.add(i);else selected.delete(i);reset()};
                    line.append(box,'第 '+(i+1)+' 批 · '+new Date(b.date).toLocaleDateString()+' · '+b.items.length+' 条'+
                        (current.has(b.date)?'':' · 当前未匹配'));list.append(line);
                }
                more.hidden=shown===choices.length;
            }
            render();reset();main.append(list,more,info);
            end.append(action('返回',advanced),remove);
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
        if(state.batches.length>=state.capacity){publish('自动档案已满，已暂停');return}
        if(!ready()||state!==settings()||!state.enabled||!slice.length||task||generating()){publish('酒馆正忙，稍后可手动整理');return}
        if(!c.generateRaw||c.onlineStatus==='no_connection'){publish('请连接酒馆模型后再整理');return}
        if(slice.some(r=>r.msg.is_system))return;
        const previous=collected(state,rows,book().archive,slice[0].id-1,true)
            .filter(r=>r.topic!=='event').slice(-12).map(r=>[r.title,r.note.slice(0,66),r.done]);
        const local=read(prefs.scope+'.scene38',{});
        const format={...state,enrich:state.enrich&&local?.enabled!==false&&
            ['weather','objects','dialogue'].some(k=>local?.[k]!==false)};
        const prompt=promptFor(slice,format,previous);
        const id=key(),owner=book(),serial=epoch;
        const valid=()=>ready()&&serial===epoch&&id===key()&&owner===book()&&settings().enabled;
        const reservation=reserve(state,prompt.length);
        if(!reservation){publish('今日请求已达上限，可在整理设置调整');return}
        if(!save(reservation)){publish('无法记录本次请求，未发送。请检查本机空间。');return}
        const own=task={key:id};
        publish('');
        let message='本次整理未完成，自动整理已暂停';
        try{
            const raw=await c.generateRaw({prompt,trimNames:false});
            if(!valid())return;
            // A batch can span excluded turns. Record those gaps so that
            // revealing the turns later does not invalidate the batch.
            const first=rows.indexOf(slice[0]);
            const spacing=slice.map(r=>rows.indexOf(r,first)-first);
            const span=spacing.at(-1)+1;
            const live=replies(ctx().chat,slice[0].id,span);
            if(live.length!==span||slice.some((r,i)=>r.source!==live[spacing[i]].source||r.privateTurn!==live[spacing[i]].privateTurn||live[spacing[i]].hidden)){
                message='原回复或可见性已变化，本次未写入，自动整理已暂停';return;
            }
            const current=settings();
            const next=received(current,raw);
            let result;
            try{result=parseResult(raw,slice,format)}catch{
                save({...next,paused:true});message='返回格式有误，自动整理已暂停，请手动重试';return;
            }
            next.paused=false;
            // Retain other candidate histories, including when the active swipe changes back.
            if(current.batches.length>=current.capacity){message='自动档案已满，已停止新增';return}
            if(span!==slice.length)result.spacing=spacing;
            next.batches=[...current.batches,result];
            message=save(next)?'已整理 '+slice.length+' 条回复':'本机空间不足，结果未写入，自动整理已暂停';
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
    // Reuse the archive's per-chat reservation and lock, but leave a manual
    // pause alone. A discarded tool result is still counted as a request.
    async function ask(prompt,validSource){
        const c=ctx(),owner=book(),serial=epoch,id=key(),st=settings();
        const failure=error=>({error});
        const current=()=>enabled()&&owner===book()&&id===key()&&epoch===serial&&settings().enabled;
        if(!ready()||!st.enabled)return failure('请先在本聊天开启智能模式。');
        if(!prompt||prompt.length>24000)return failure('本次内容过长，请缩短后重试。');
        if(task||generating())return failure('还有请求未完成，请稍后再试。');
        if(!c.generateRaw||c.onlineStatus==='no_connection')return failure('请先连接酒馆模型。');
        if(!validSource())return failure('依据已变化，请关闭后重新选择。');
        const reservation=reserve(st,prompt.length);
        if(!reservation)return failure('今天的请求已达上限，可在整理设置调整。');
        if(!save(reservation))return failure('无法保存用量，本次未发送。');
        const own=task={key:id,manual:true};notice='';
        try{
            const raw=await c.generateRaw({prompt,trimNames:false});
            if(!current())return failure('聊天已变动，结果已丢弃。');
            if(!save({...received(settings(),raw),paused:st.paused}))return failure('用量保存失败，已暂停自动整理。');
            if(!validSource()||!ready())return failure('原文或候选已变动，结果已丢弃。');
            if(typeof raw!=='string'||raw.length>60000)return failure('返回内容无效，没有应用。');
            const body=raw.replace(/<think>[\s\S]*?<\/think>/gi,'');
            try{
                const value=JSON.parse(body.slice(body.indexOf('{'),body.lastIndexOf('}')+1));
                if(!value||typeof value!=='object'||Array.isArray(value))throw Error();
                return {value};
            }catch{return failure('模型没有返回合适的内容，保留当前设置。')}
        }catch{
            if(current())save({...settings(),paused:st.paused});
            return failure('本次分析未完成，未自动重试。');
        }finally{
            if(task===own)task=null;
            if(current()&&panels.page())paint(panels.panel);
            resume();
        }
    }
    function auto(){
        deferred=false;
        if(!enabled()||!settings().enabled||settings().paused||settings().manualOnly||daily(settings()).full||stopped)return;
        if(document.hidden||task){deferred=true;return}
        if(!ready()||generating())return;
        if(settings().batches.length>=settings().capacity){publish('自动档案已满，已暂停');return}
        const pending=batch(false,true);
        if(pending.slice.length>=pending.state.every)void processBatch(pending);
    }
    function resume(){
        if(!deferred||document.hidden||task||started||stopped)return;
        clearTimeout(timer);timer=setTimeout(auto,700);
    }
    listen(document,'visibilitychange',resume);
    for(const name of ['MESSAGE_RECEIVED','CHARACTER_MESSAGE_RENDERED','MORE_MESSAGES_LOADED'])on(name,invalidate);
    on('GENERATION_STARTED',(type,opts,dry)=>{
        if(dry||!enabled()||['quiet','impersonate'].includes(type))return;
        clearTimeout(timer);deferred=false;started=true;stopped=false;
    });
    on('GENERATION_STOPPED',()=>{stopped=true;started=deferred=false;clearTimeout(timer)});
    on('GENERATION_ENDED',()=>{
        if(!started||stopped||!enabled())return;
        started=false;clearTimeout(timer);
        if(settings().enabled&&!settings().manualOnly)timer=setTimeout(auto,1700);
    });
    for(const name of ['MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_SWIPE_DELETED'])on(name,()=>{
        if(!enabled())return;
        invalidate();notice='';refresh?.();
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
    return {ask,hints,invalidate,get inFlight(){return !!task},view,status,reset,paint,choose,advanced,recap,removeAuto,subscribe(fn){refresh=fn;return ()=>{if(refresh===fn)refresh=null}}};
}
