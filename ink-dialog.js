import {node} from './ui.js';
import {action,field} from './dialogs.js';
import {contrast} from './pigments.js';
import {cleanInk,families,inkColor,validInk,rgb,replaces} from './ink.js';

const modes=[['off','跟随原色'],['all','统一字色'],['avoid','屏蔽色系']];
const defaults={light:'#262626',dark:'#e6e6e6'};

export function createInkDialog({prefs,appearance,pop,route,toolsOnly,enabled,notify,update}){
    return ()=>{
        const start=appearance.get(),slot=prefs.slot();
        if(toolsOnly()||prefs.get().prose==='card'){
            notify('请先切换到书房排版，并选择智能兼容或书房优先。');return;
        }
        const saved=prefs.get().readerInk;
        const draft={mode:'off',...defaults,...saved,avoid:[...(saved?.avoid||[])]};
        let side=start.night?'dark':'light';
        pop.open('ink','字体颜色',(main,end)=>{
            const controls=node('div','jt39-inks'),modeRow=node('div','jt39-ink-modes');
            const preview=node('div','jt39-ink-preview'),prose=node('span','','暮色落在书页上。'),voice=node('span','','「再读一页吧。」');
            const hint=node('small','jt2-muted'),filter=node('div'),chips=node('div','jt39-ink-chips');
            const switcher=node('div','jt39-ink-sides'),picker=node('input'),hex=field('六位色号','#262626',7);
            const status=node('small','jt39-ink-status'),settings=node('div','jt39-ink-fields');
            const caption=node('h3'),line=node('div','jt39-ink-line');
            const title=node('h3','','避开的颜色 · 可多选');
            status.setAttribute('role','status');
            picker.type='color';picker.setAttribute('aria-label','选择字体颜色');hex.spellcheck=false;
            const apply=action('应用字色',()=>{
                if(!enabled()||prefs.slot()!==slot||toolsOnly()||prefs.get().prose==='card'){
                    status.textContent='阅读布局已切换，请重新打开。';return;
                }
                if(apply.disabled)return;
                prefs.patch({readerInk:cleanInk(draft)});
                pop.close();update(false);route('reading',{fromPanel:true});
            },'jt2-filled');
            const buttons=(bar,list,fn)=>list.map(([key,label])=>{
                const b=action(label,()=>fn(key),'jt2-chipbtn');
                b.dataset.inkChoice=key;bar.append(b);return b;
            });
            const choices=buttons(modeRow,modes,key=>{draft.mode=key;render()});
            const switches=buttons(switcher,[['light','浅色纸'],['dark','深色纸']],key=>{side=key;render()});
            const toggles=buttons(chips,families,key=>{
                draft.avoid=draft.avoid.includes(key)?draft.avoid.filter(k=>k!==key):[...draft.avoid,key];
                render();
            });
            for(const [i,b] of toggles.entries()){
                const dot=node('i');dot.style.backgroundColor=families[i][2];dot.setAttribute('aria-hidden','true');b.prepend(dot);
            }
            function select(items,picked){
                for(const b of items)b.setAttribute('aria-pressed',String(picked(b.dataset.inkChoice)));
            }
            function render(editing=false){
                const off=draft.mode==='off',avoid=draft.mode==='avoid',dark=side==='dark';
                const vars=start.palette?.vars||{},current=dark===!!start.night;
                const paper=(current&&vars['--jt-page'])||(dark?'#242426':'#faf1dc');
                const normal=(current&&vars['--SmartThemeBodyColor'])||(dark?'#e4e4e4':'#282828');
                const accent=(current&&vars['--SmartThemeQuoteColor'])||(dark?'#efb580':'#8c452f');
                const config=cleanInk(draft),chosen=inkColor(config,dark);
                const color=source=>replaces(config,source)?chosen:source;
                preview.style.backgroundColor=paper;
                prose.style.color=color(normal);voice.style.color=color(accent);
                select(choices,k=>draft.mode===k);select(switches,k=>side===k);select(toggles,k=>draft.avoid.includes(k));
                settings.hidden=off;filter.hidden=!avoid;
                hint.textContent=off?'使用主题与角色原有配色。':avoid?'只替换选中的色系，其他颜色保留。近灰色请用「统一字色」。':'普通正文、对白和旁白都用选定的颜色。';
                caption.textContent=(avoid?'替换色':'字体颜色')+' · '+(current?'当前纸色':'示例纸色');
                if(!editing)hex.value=draft[side].toUpperCase();
                picker.value=draft[side];
                const invalid=!off&&!validInk(hex.value);
                const conflict=avoid&&[draft.light,draft.dark].some(c=>replaces(draft,c));
                apply.disabled=invalid||avoid&&!draft.avoid.length;
                const bg=rgb(paper),ratio=chosen&&bg?contrast(bg,rgb(chosen)):0;
                status.textContent=off?'应用后恢复原色，不更改角色设置。':invalid?'请输入六位色号，如 #263544。':
                    !config?'请点选要避开的色系。':conflict?'替换色也属于避开的色系，对应纸色将使用中性灰。':
                    ratio?'预计对比度 '+ratio.toFixed(1)+' ∶ 1'+(ratio<4.5?' · 偏低，可试试推荐色。':''):'';
            }
            picker.oninput=()=>{draft[side]=picker.value;render()};
            hex.oninput=()=>{
                if(/^[a-f0-9]{6}$/i.test(hex.value))hex.value='#'+hex.value;
                if(validInk(hex.value))draft[side]=hex.value.toLowerCase();
                render(true);
            };
            preview.append(prose,voice);filter.append(title,chips);
            line.append(picker,hex,action('推荐色',()=>{draft[side]=defaults[side];render()}));
            settings.append(filter,caption,switcher,line);
            controls.append(preview,modeRow,hint,settings,status,node('small','jt2-muted','浅色纸和深色纸分别选色。仅影响本机阅读，不会删字或改动主题文件。'));
            main.append(controls);
            end.append(action('取消',()=>{pop.close();route('reading',{fromPanel:true})}),apply);
            render();return choices.find(b=>b.getAttribute('aria-pressed')==='true');
        });
    };
}
