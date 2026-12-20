import {range,clamp,ctx,bookKey,byId} from './state.js';
import {adjustPrint} from './press.js';
import {node} from './ui.js';
import {action} from './dialogs.js';

// Preview only through the rendering path. The stored recipe stays unchanged
// until Save, including the user's original "house" vs "mix" choice.
export function createComfort({prefs,appearance,pop,update,enabled,notify,journal,route}){
    const key=()=>bookKey(prefs.scope,ctx());
    let trial=null;
    function value(){
        const p=prefs.get();
        return trial&&trial.from===p&&trial.session===key()&&trial.owner===prefs.target()?trial.value:p;
    }
    function open(){
        const layout=appearance.get(),from=prefs.get(),owner=prefs.target(),session=key();
        if(from.prose==='card'){
            notify('原卡优先保留了正文排版。可在偏好里切回智能兼容再调。');return;
        }
        const {base,narrow,press}=layout,type=layout.type||from;
        const read=k=>type[k]??base[k]??0;
        const less=narrow?'margin':'width';
        const fixes=[
            ['字太小','放大字号',{size:read('size')+1.5}],
            ['文字太挤','拉开字距和段距',{letter:read('letter')+.025,gap:read('gap')+.18}],
            ['容易串行','增加行距，分清段落',{line:read('line')+.18,gap:read('gap')+.1}],
            ['一行太长',narrow?'加宽页边':'收窄版心',{[less]:narrow?read('margin')+6:Math.min(read('width'),layout.visibleWidth||read('width'))-90}],
            ['字色太淡','增加字重，保留旁白亮度',{weight:read('weight')+100,aside:false}],
            ['背景抢眼','减轻纸纹，关闭动态装饰',{grain:0,motion:false}]
        ];
        const names={size:'字号',line:'行距',gap:'段距',letter:'字距',margin:'页边',width:'页宽',weight:'字重',aside:'弱化旁白',grain:'纸纹',motion:'动态装饰'};
        const original=journal.changingLayout(),basePin=original?.at||journal.anchor(true);
        pop.open('comfort','帮我调一调',(main,end,dispose)=>{
            const group=node('div','jt34-fixes'),hint=node('small','jt34-explain'),data=node('small','jt34-adjust');
            hint.setAttribute('role','status');
            const choices=new Set(),buttons=[];
            let patch={},saved=null;
            const reset=action('看原样',()=>{choices.clear();show()});
            const commit=action('保留调整',()=>{
                if(!current())return cancel();
                if(saved){done();return}
                trial=null;
                const revert=prefs.snapshot();
                prefs.adjust(press,patch);
                saved={value:prefs.get(),revert};update();
                hint.textContent=prefs.linked()?'已用于当前角色或群聊':'已用于本机当前布局';
                for(const b of buttons)b.disabled=true;
                reset.hidden=true;undo.hidden=false;
                commit.textContent='完成';
            },'jt2-filled');
            const undo=action('撤销',()=>{
                if(saved&&current()&&saved.revert()){
                    update();done();original?.apply();notify('已恢复调整前的排版');
                }else cancel();
            });
            undo.hidden=true;
            const current=()=>enabled()&&owner===prefs.target()&&session===key()&&
                prefs.get()===(saved?.value||from)&&appearance.get().press===press;
            function cancel(){pop.close();notify('阅读环境已变化，请重新调整。')}
            function done(){pop.close();route('reading',{fromPanel:true})}
            function show(){
                if(!current())return cancel();
                patch={};
                for(let i=0;i<fixes.length;i++){
                    const selected=choices.has(i);
                    buttons[i].setAttribute('aria-pressed',String(selected));
                    if(!selected)continue;
                    for(const [k,v] of Object.entries(fixes[i][2])){
                        if(!range[k]){if(read(k)!==v)patch[k]=v;continue}
                        const [min,max,step]=range[k];
                        const n=+clamp(Math.round(v/step)*step,min,max).toFixed(3);
                        if(n!==read(k))patch[k]=k==='gap'?Math.max(n,patch[k]||0):n;
                    }
                }
                const changed=Object.entries(patch);
                trial=changed.length?{from,owner,session,value:{...from,...adjustPrint(from,press,patch)}}:null;
                update();
                if(basePin)journal.settle(basePin);
                commit.disabled=!changed.length;reset.disabled=!choices.size;
                hint.textContent=!choices.size?'可多选，直接看上方正文。关闭即还原。':
                    changed.length?[...choices].map(i=>fixes[i][1]).join(' · '):'当前已经是这个效果。';
                data.textContent=changed.map(([k,v])=>names[k]+(typeof v==='boolean'?(v?'开':'关'):' '+v)).join('　');
            }
            fixes.forEach(([label],i)=>{
                const b=action(label,()=>{if(choices.has(i))choices.delete(i);else choices.add(i);show()},'jt2-chipbtn');
                b.dataset.fix=String(i);buttons.push(b);group.append(b);
            });
            main.append(group,hint,data);end.append(reset,undo,commit);
            dispose(()=>{
                const active=trial;trial=null;
                if(active&&enabled()&&session===key()&&byId('chat')?.isConnected){
                    update();if(basePin&&owner===prefs.target())original?original.apply():journal.settle(basePin);
                }
            });
            show();return buttons[0];
        });
    }
    return {value,open};
}
