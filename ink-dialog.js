import {node} from './ui.js';
import {action,field} from './dialogs.js';
import {look,generating} from './state.js';
import {contrast,fit} from './pigments.js';
import {cleanInk,families,inkColor,inkDefaults,inkHex,limit,originalInks,validInk,rgb,replaces} from './ink.js';
import {visibleInks} from './ink-sample.js';

const modes=[['off','跟随原色'],['auto','角色配色'],['all','统一字色'],['roles','分项字色'],['avoid','指定替换']];
const roles=[['body','正文','窗外渐暗。'],['quote','对白','「再一页。」'],['aside','旁白','风声轻了。']];
const sides=[['light','浅色纸'],['dark','深色纸']];
const toggle=(list,k)=>list.includes(k)?list.filter(v=>v!==k):[...list,k];
function swatch(button,color){
    const dot=node('i');dot.style.backgroundColor=color;dot.setAttribute('aria-hidden','true');button.prepend(dot);
}
function samplePaper(start,p,side){
    const dark=side==='dark',current=dark===!!start.night;
    const palette=current?start.palette:look(p[side])||look(dark?'night':'day');
    return {dark,current,bg:palette.vars['--jt-page'],name:palette.title||'自定',
        source:originalInks(palette.vars,p,current&&start.fit)};
}
export function createInkDialog({prefs,appearance,pop,route,toolsOnly,enabled,notify,update,chat,journal}){
    return ()=>{
        const start=appearance.get(),target=prefs.target(),slot=prefs.slot(),owner=journal.state().book;
        if(toolsOnly()||prefs.get().prose==='card'){
            notify('请先切换到书房排版，并选择智能兼容或书房优先。');return;
        }
        const saved=prefs.get().readerInk;
        const draft={mode:'auto',...inkDefaults.body,...saved,avoid:[...(saved?.avoid||[])],exact:[...(saved?.exact||[])]};
        for(const key of ['quote','aside'])draft[key]={...inkDefaults[key],...saved?.[key]};
        let side=start.night?'dark':'light',role='body',samples;
        const selected=()=>draft.mode==='roles'&&role!=='body'?draft[role]:draft;
        pop.open('ink','字体颜色',(main,end)=>{
            const controls=node('div','jt39-inks'),modeRow=node('div','jt39-ink-modes');
            const previews=node('div','jt39-ink-sides'),pages=new Map();
            const hint=node('small','jt2-muted'),filter=node('div'),chips=node('div','jt39-ink-chips');
            const roleRow=node('div','jt39-ink-roles'),picker=node('input'),hex=field('六位色号','#262626',7);
            const status=node('small','jt39-ink-status'),settings=node('div','jt39-ink-fields');
            const caption=node('h3'),line=node('div','jt39-ink-line');
            const exact=node('div','jt39-ink-exact'),exactHint=node('small','jt2-muted');
            const title=node('h3','','屏蔽色系 · 可多选');
            status.setAttribute('role','status');
            picker.type='color';picker.setAttribute('aria-label','选择字体颜色');hex.spellcheck=false;
            hex.setAttribute('autocapitalize','characters');
            const apply=action('应用字色',()=>{
                if(!enabled()||prefs.slot()!==slot||prefs.target()!==target||journal.state().book!==owner||
                    toolsOnly()||prefs.get().prose==='card'||generating()){
                    status.textContent='当前聊天或阅读状态已改变，请重新打开。';return;
                }
                if(apply.disabled)return;
                prefs.patch({readerInk:cleanInk(draft)});
                pop.close();update(false);route('reading',{fromPanel:true});
            },'jt2-filled');
            function buttons(bar,list,fn){
                return list.map(([key,label])=>{
                    const b=action(label,()=>fn(key),'jt2-chipbtn');
                    b.dataset.inkChoice=key;bar.append(b);return b;
                });
            }
            const choices=buttons(modeRow,modes,key=>{draft.mode=key;render()});
            const parts=buttons(roleRow,roles,key=>{role=key;render()});
            const toggles=buttons(chips,families,key=>{draft.avoid=toggle(draft.avoid,key);render(true)});
            for(const [i,b] of toggles.entries())swatch(b,families[i][2]);
            for(const [key,label] of sides){
                const paper=samplePaper(start,start.type||prefs.get(),key);
                const b=action('',()=>{side=key;render()},'jt39-ink-preview');
                b.dataset.inkChoice=key;b.style.backgroundColor=paper.bg;
                const head=node('small','',label+' · '+(paper.current?'当前':paper.name));
                head.style.color=paper.source.body;
                const lines=roles.map(([type,,text])=>{
                    const el=node('span','',text);el.dataset.sample=type;return el;
                });
                const replacement=node('span','jt39-ink-replacement','替换后示例');
                const score=node('small','jt39-ink-score');
                const card=node('div','jt39-ink-card');
                b.append(head,...lines,replacement);card.append(b,score);previews.append(card);
                pages.set(key,{...paper,b,lines,score,label,replacement});
            }
            function select(items,picked){
                for(const b of items)b.setAttribute('aria-pressed',String(picked(b.dataset.inkChoice)));
            }
            function drawSamples(){
                if(!samples){
                    samples=visibleInks(chat);
                    const available=new Set([...draft.exact,...samples]);
                    for(const color of available){
                        const b=action(color.toUpperCase(),()=>{
                            draft.exact=toggle(draft.exact,color);render(true);
                        },'jt2-chipbtn');
                        b.dataset.inkExact=color;swatch(b,color);
                        b.title=samples.includes(color)?'本页原色':'已保存的色号';
                        exact.append(b);
                    }
                }
                for(const b of exact.children){
                    const checked=draft.exact.includes(b.dataset.inkExact);
                    b.setAttribute('aria-pressed',String(checked));
                    b.disabled=!checked&&draft.exact.length>=limit;
                }
                exactHint.textContent=exact.childElementCount?
                    '已选 '+draft.exact.length+' / '+limit+'，含已保存色号。只替换相同色号，可与色系叠加。':
                    '本屏没有可选的普通文字，仍可按色系替换。';
            }
            function render(editing=false){
                const auto=draft.mode==='auto',off=auto||draft.mode==='off',avoid=draft.mode==='avoid',split=draft.mode==='roles';
                const active=split?role:'body',value=selected()[side];
                const config=cleanInk(draft),low=[],conflicts=[];
                select(choices,k=>draft.mode===k);select(parts,k=>role===k);select(toggles,k=>draft.avoid.includes(k));
                settings.hidden=off;filter.hidden=!avoid;roleRow.hidden=!split;
                for(const [i,b] of parts.entries()){
                    const type=roles[i][0];
                    const color=(type==='body'?draft:draft[type])[side];
                    if(!b.firstElementChild)swatch(b,color);
                    b.firstElementChild.style.backgroundColor=color;
                }
                if(avoid)drawSamples();
                if(!editing)hex.value=value.toUpperCase();
                picker.value=value;
                const invalid=!off&&!validInk(hex.value);
                hex.setAttribute('aria-invalid',String(invalid));
                for(const [key,page] of pages){
                    const {dark,bg,source,lines,label,b,score,replacement}=page;
                    b.setAttribute('aria-pressed',String(key===side));
                    const shown=inkColor(config,dark,active)||draft[key];
                    replacement.hidden=!avoid;replacement.style.color=shown;
                    if(avoid&&config&&shown!==draft[key])conflicts.push(label);
                    const ratios=roles.map(([type,name],i)=>{
                        const base=source[type];
                        const color=replaces(config,base)?inkColor(config,dark,type):base;
                        lines[i].style.color=color;lines[i].hidden=avoid&&type==='aside';
                        const ratio=contrast(rgb(bg),rgb(avoid?shown:color));
                        if(ratio<4.5&&(split||i===0))low.push(label+(split?'的'+name:''));
                        return ratio;
                    });
                    const n=split?ratios[roles.findIndex(([k])=>k===role)]:Math.min(...ratios);
                    score.dataset.low=String(n<4.5);
                    score.textContent=(n<4.5?'偏低 ':'')+(avoid?'替换色 ':split?roles.find(([k])=>k===role)[1]+' ':off?'最低 ':'')+n.toFixed(2)+' ∶ 1';
                }
                hint.textContent=auto?'开启「入戏 → 角色对白」时，对白使用角色专属或自动配色。示例仅展示主题色。':
                    off?'恢复主题和原卡字色，关闭角色对白的额外着色。角色字体、引号样式和已保存的配色都会保留。':
                    avoid?'点纸面调整替换色。下方可选本页原色，或屏蔽整个色系。':
                    split?'点纸面和文字类型，分别设置六种字色。':'点纸面选色。正文、对白与旁白统一使用该颜色。';
                const name=split?roles.find(([k])=>k===role)[1]:avoid?'替换色':'统一字色';
                caption.textContent=pages.get(side).label+' · '+name;
                apply.disabled=invalid||avoid&&!config;
                const notes=[];
                if(invalid)notes.push('请输入六位色号，如 #263544。');
                if(avoid&&!config)notes.push('请至少选一个色系或一个色号。');
                if(conflicts.length)notes.push(conflicts.join('、')+'的替换色也被选中，将用未被屏蔽的中性灰。');
                if(!off&&config&&low.length)notes.push([...new Set(low)].join('、')+'对比度低于 4.5 ∶ 1，可用「推荐色」调整。');
                status.textContent=notes.join(' ');status.hidden=!notes.length;
            }
            picker.oninput=()=>{selected()[side]=picker.value;render()};
            hex.oninput=()=>{
                if(/^[a-f0-9]{6}$/i.test(hex.value))hex.value='#'+hex.value;
                if(validInk(hex.value))selected()[side]=hex.value.toLowerCase();
                render(true);
            };
            const recommend=action('推荐色',()=>{
                const type=draft.mode==='roles'?role:'body',old=selected()[side],page=pages.get(side);
                const bg=rgb(page.bg),color=inkHex(fit(rgb(old),[bg]));
                selected()[side]=color===old?inkHex(fit(rgb(inkDefaults[type][side]),[bg])):color;
                if(draft.mode==='avoid'){
                    const p=cleanInk(draft);
                    if(p&&replaces(p,selected()[side]))selected()[side]=inkColor(p,page.dark);
                }
                render();
            });
            filter.append(node('h3','','从本页取色 · 精确替换'),exact,exactHint,title,chips);
            line.append(picker,hex,recommend);
            settings.append(roleRow,caption,line);
            controls.append(modeRow,previews,hint,settings,status,filter,
                node('small','jt2-muted','对比度按预览纸色估算。仅在本机生效，取消不会改动当前阅读。'));
            main.append(controls);
            end.append(action('取消',()=>{pop.close();route('reading',{fromPanel:true})}),apply);
            render();return choices.find(b=>b.getAttribute('aria-pressed')==='true');
        });
    };
}
