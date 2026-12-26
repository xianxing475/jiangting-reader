import {node} from './ui.js';
import {action} from './dialogs.js';
import {visibleStory} from './passage.js';
import {byId,range,clamp,generating} from './state.js';
import {family,faces,fontRoles} from './collection.js';
import {inkColor,replaces,originalInks} from './ink.js';
import {texture} from './materials.js';

const fallback={lines:[[['','窗外的雨停了。她拂去书页上的花瓣，轻声问，'],['q','“明年，你还来这里吗？”']],[['em','薄薄的纸上，留下了一枚浅红的印。']]]};
export function specimen(parent,sample,p,base,fonts,paper,quiet=false){
    const v={...base,...p};
    const sources=v.readerInk&&originalInks(paper?.vars||{},v,document.body.classList.contains('jt33-fit'));
    const page=node('div','jt37-page'),body=family(p.font,!!fonts.name);
    const byRole=k=>p[k]&&p[k]!=='inherit'?family(p[k],!!fonts.name):body;
    const title=node('strong','',sample===fallback?'窗前一页':'第 '+sample.number+' 层');
    page.append(title);title.style.fontFamily=byRole('headingFont');
    for(const parts of sample.lines){
        const row=node('p');
        row.style.marginBlockStart=v.gap+'em';row.style.textIndent=v.indent?'2em':'0';
        for(const [role,value] of parts){
            const span=node('span','',value);
            if(role==='q'){
                span.style.fontFamily=byRole('quoteFont');
                if(v.quote)span.style.color='var(--SmartThemeQuoteColor,var(--jt-accent))';
            }else if(role==='em'){
                span.style.fontFamily=byRole('asideFont');if(v.aside)span.style.opacity='.75';
            }
            if(v.readerInk){
                const type=role==='q'?'quote':role==='em'?'aside':'body';
                span.style.color=replaces(v.readerInk,sources[type])?inkColor(v.readerInk,paper?.dark,type):sources[type];
                span.style.removeProperty('opacity');
            }
            row.append(span);
        }
        page.append(row);
    }
    Object.assign(page.style,{fontFamily:body,fontSize:v.size+'px',fontWeight:String(v.weight),
        lineHeight:String(v.line),letterSpacing:v.letter+'em',textAlign:v.align});
    if(paper?.vars)for(const k of ['--jt-ink','--jt-page','--jt-sub','--jt-accent','--SmartThemeQuoteColor']){
        if(paper.vars[k])page.style.setProperty(k,paper.vars[k]);
    }
    if(!quiet&&v.grain>0&&v.texture!=='plain')page.style.backgroundImage=texture(v.texture,paper?.id||'day',v.grain,!!paper?.dark);
    parent.replaceChildren(page);
}
export function createProof({pop,prefs,appearance,fonts,enabled,update,notify,route,journal}){
    return function open(){
        if(generating()||!enabled())return;
        const start=appearance.get(),target=prefs.target(),owner=journal.state().book;
        if(!start.type||start.type.prose==='card'){notify('请先在正文适配中选择智能兼容或书房优先。');return}
        const sample=visibleStory(byId('chat'))||fallback;
        const old=start.type,draft={...old},patch={};
        const valid=()=>enabled()&&!generating()&&owner===journal.state().book&&prefs.target()===target&&appearance.get().press===start.press;
        pop.open('proof','排版试读',(main,end,dispose)=>{
            const tray=node('div','jt37-sticky'),label=node('small','jt2-muted'),page=node('div','jt37-sample');
            const compare=action('看调整前',()=>{before=!before;render()});
            let before=false,holding=false,ended=false;
            const strip=node('div','jt37-between');
            strip.append(label,compare);tray.append(strip,page);main.append(tray);
            const form=node('div','jt37-form');main.append(form);
            const current=()=>holding||before;
            function render(){
                if(ended)return;
                const showing=current(),state=showing?old:draft;
                label.textContent=(sample===fallback?'试读样文':'当前剧情')+' · '+(showing?'调整前':'调整后');
                compare.textContent=before?'看调整后':'看调整前';
                compare.setAttribute('aria-pressed',String(before));
                fonts.activate(draft,true);
                specimen(page,sample,state,start.base,fonts,start.palette,start.lite||start.borrowed);
            }
            // An explicit button works with touch, keyboards and screen readers.
            const peek=action('按住对比',()=>{},'jt2-link');
            const hold=flag=>{holding=flag;render()};
            peek.addEventListener('pointerdown',e=>{if(e.button===0){peek.setPointerCapture(e.pointerId);hold(true)}});
            for(const name of ['pointerup','pointercancel','lostpointercapture','blur'])peek.addEventListener(name,()=>{if(holding)hold(false)});
            peek.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!holding)hold(true)}});
            peek.addEventListener('keyup',()=>{if(holding)hold(false)});
            function set(k,value){before=false;patch[k]=draft[k]=value;render()}
            const fields=[['size','字号'],['line','行距'],['gap','段距'],['letter','字距'],['weight','字重']];
            if(!start.lite&&!start.borrowed)fields.push(['grain','纹理浓度']);
            for(const [k,t] of fields){
                const row=node('label','jt37-range'),slider=node('input'),output=node('output');
                slider.type='range';[slider.min,slider.max,slider.step]=range[k];
                slider.value=String(clamp(old[k]??start.base[k],+slider.min,+slider.max));
                const display=()=>{output.textContent=slider.value+(k==='size'?' px':k==='grain'?'%':'')};
                display();slider.oninput=()=>{display();set(k,+slider.value)};
                row.append(node('span','',t),slider,output);form.append(row);
            }
            for(const [k,t] of [['font','正文'],...fontRoles]){
                const row=node('label','jt35-choice',t),sel=node('select');
                if(k!=='font')sel.add(new Option('跟随正文','inherit'));
                for(const f of faces)if(f.id!=='local'||fonts.name)sel.add(new Option(f.name,f.id));
                for(const f of fonts.list())sel.add(new Option(f.name,'file.'+f.id));
                sel.value=old[k];sel.onchange=()=>set(k,sel.value);row.append(sel);form.append(row);
            }
            const note=node('small','jt2-muted','仅在此处试排，确认后再应用到本页。');
            main.append(note);
            const cancel=action('取消',()=>{pop.close();route('reading',{fromPanel:true})});
            const apply=action('应用排版',()=>{
                if(!valid()){note.textContent='当前聊天或排版已改变，请重新试读。';return}
                pop.close();
                if(Object.keys(patch).length)prefs.adjust(start.press,patch);
                update();route('reading',{fromPanel:true});
            },'jt2-filled');
            dispose(()=>{ended=true;fonts.activate(null,true);page.replaceChildren()});
            end.append(cancel,peek,apply);render();return compare;
        });
    };
}
