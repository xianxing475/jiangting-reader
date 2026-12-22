import {division,cleanNote,instruction,voices} from './chapter-prompt.js';
import {chapterNode,chapterStyle} from './chapters.js';
import {action,field} from './dialogs.js';
import {node} from './ui.js';
import {generating} from './state.js';

const examples={auto:'雨夜来信',poem:'春风落在信纸上',couplet:'夜雨轻敲窗　故人寄远书',mystery:'没有邮戳的信',
    light:'今晚的邮差有点奇怪',brief:'余温',cinema:'午夜末班车',custom:'雨夜来信'};
function row(title,input){
    const part=node('label','jt35-choice',title);
    input.setAttribute('aria-label',title);
    part.append(input);return part;
}
function select(key,list,value){
    const input=node('select');
    for(const [id,title] of list)input.add(new Option(title,id));
    input.dataset.chapter=key;input.value=value;return input;
}
export function chapterSettings({pop,journal,route,toolsOnly}){
    const source=journal.state().book;
    if(!journal.state().available||generating())return;
    pop.open('chapters','章节设置',(main,end)=>{
        const draft=division(source.division);
        const status=node('small','jt2-muted','仅当前聊天');
        status.setAttribute('role','status');
        const back=()=>{pop.close();route('toc',{fromPanel:true})};
        function toggle(key,label,help){
            const b=action('',()=>{
                draft[key]=!draft[key];
                if(!draft.enabled)draft.ai=false;
                if(key==='ai'||!draft.enabled){
                    draft.declined=!draft.ai;
                    draft.smartLinked=false;
                }
                refresh();
            },'jt35-switch');
            b.dataset.chapter=key;b.setAttribute('role','switch');b.setAttribute('aria-label',label);
            const caption=node('span','',label);
            caption.append(node('small','',help));
            const knob=node('i');knob.setAttribute('aria-hidden','true');
            b.append(caption,knob);
            return b;
        }
        const enabled=toggle('enabled','一回复一章','按整段聊天编号，对模型隐藏的回复也会保留。');
        const more=node('div','jt35-options');
        const view=select('view',[['ornament','风格题花'],['simple','简约标题'],['list','仅目录显示']],draft.view);
        const preview=node('div','jt35-example');
        preview.setAttribute('aria-label','章名示例');
        const titleView=row('正文题头',view);
        const ai=toggle('ai','AI 智能章名','随新回复一起起名，不另调模型。标题随回复存进聊天。');
        const options=node('div','jt35-naming');
        const voice=select('voice',voices,draft.voice);
        const note=field('写下起名要求，例如「用五个字，带一点古意」',draft.note,160,'textarea');
        note.dataset.chapter='note';
        const detail=node('details','jt35-instruction'),body=node('p');
        detail.append(node('summary','','查看随回复发送的提示词'),body);
        options.append(row('起名风格',voice),note,detail);
        const fallback=node('small','jt35-tip');
        const spare=toolsOnly()||document.body.classList.contains('jt2-safe');
        more.append(titleView,preview,ai,options,fallback);
        main.append(enabled,more);
        const apply=action('保存',()=>{
            if(generating()||source!==journal.state().book){status.textContent='请重新打开目录';return}
            if(draft.enabled&&draft.ai&&draft.voice==='custom'&&!cleanNote(draft.note)){
                status.textContent='请填写起名要求';note.focus();return;
            }
            if(journal.configureChapters(draft))back();
            else status.textContent='未能保存，请检查本机空间';
        },'jt2-filled');
        apply.dataset.chapter='save';
        end.append(status,action('取消',back),apply);
        function refresh(){
            for(const b of [enabled,ai])b.setAttribute('aria-checked',String(draft[b.dataset.chapter]));
            more.hidden=!draft.enabled;
            options.hidden=!draft.ai;
            note.hidden=draft.voice!=='custom';
            titleView.hidden=spare;
            const name=draft.ai?examples[draft.voice]:'';
            const r={serial:'第十二章',name,display:'第十二章'+(name?' · '+name:'')};
            const {style,compact}=chapterStyle(draft);
            const list=spare||draft.view==='list';
            preview.replaceChildren(list?node('span','jt35-sample-row',r.display):chapterNode(r,style,compact));
            body.textContent=instruction(draft);
            fallback.textContent=(spare?'当前模式保留原排版，只在目录显示章名。':list?'原文已有的标题仍会保留。':'')+
                (draft.ai?'续写不加提示，不为旧消息补起名。模型没写标题时用编号，可在目录中改名。':'自动识别开头的标题，点目录中的铅笔可改名。');
            status.textContent='仅当前聊天';
        }
        view.onchange=()=>{draft.view=view.value;refresh()};
        voice.onchange=()=>{draft.voice=voice.value;refresh()};
        note.oninput=()=>{draft.note=note.value;body.textContent=instruction(draft);status.textContent='仅当前聊天'};
        refresh();
        return enabled;
    });
}
