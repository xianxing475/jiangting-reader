import {SWIPE_DIRECTION} from '/scripts/constants.js';
import {byId,bookKey,ctx,generating,hash,read,write,analyze} from './state.js';
import {node} from './ui.js';
import {action} from './dialogs.js';

// Plain-text preview only. Never insert model-generated markup in the document.
function plain(value){
    return String(value||'')
        .replace(/(?:^|\n)\s*(?:\x60{3,}|~{3,})[\s\S]*?(?:\x60{3,}|~{3,}|$)/g,'\n')
        .replace(/<(script|style|iframe|think|thinking|reasoning|details|pre|code|svg|statusbar|updatevariable|head|metadata)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
        .replace(/<br\s*\/?>|<\/(?:p|li|h[1-6])>/gi,'\n').replace(/<[^>\n]{1,1500}>/g,'')
        .replace(/\{\{[^}]{0,2000}\}\}|!\[[^\]]*\]\([^)]*\)/g,'').replace(/\n[ \t]*\n(?:\s*\n)+/g,'\n\n').trim();
}
export function createCompare({prefs,pop,enabled,notify}){
    const address=()=>bookKey(prefs.scope,ctx());
    const valid=m=>m&&!m.is_user&&!m.is_system&&Array.isArray(m.swipes)&&m.swipes.length>1&&m.extra?.swipeable!==false;
    function available(){return Boolean(valid(ctx().chat.at(-1)))}
    function open(){
        const c=ctx(),n=c.chat.length-1,m=c.chat[n],origin=address();
        if(!origin||!valid(m)){notify('最后一条角色回复有两个以上版本时可对照。');return}
        if(generating()||byId('curEditTextarea')){notify('请先结束生成或消息编辑。');return}
        const sel=Number(m.swipe_id??0),versions=m.swipes.slice();
        if(!Number.isInteger(sel)||sel<0||sel>=versions.length){notify('当前回复正在切换，请稍后再试。');return}
        versions[sel]=m.mes;
        const key=origin+'.stars',saved=read(key);
        const stars=new Set(Array.isArray(saved)?saved.slice(-200):[]);
        const id=i=>hash(String(versions[i]));
        const label=i=>'版本 '+(i+1)+(i===sel?' · 当前':'')+(stars.has(id(i))?'  ★':'');
        const sides=[sel,sel>0?sel-1:1];let busy=false;
        pop.open('compare','回复对照',(main,foot)=>{
            const hint=node('small','jt2-muted','仅预览现有版本，采用后由酒馆切换。');
            foot.append(hint,action('关闭',pop.close,'jt2-link'));
            const display=()=>{
                main.replaceChildren();
                for(const [side,chosen] of sides.entries()){
                    const col=node('article','jt2-version');
                    const head=node('div','jt2-pick');
                    const select=node('select');select.setAttribute('aria-label',side?'第二个版本':'第一个版本');
                    for(let i=0;i<versions.length;i++)select.add(new Option(label(i),String(i),false,i===chosen));
                    select.addEventListener('change',()=>{
                        const next=Number(select.value);
                        if(next===sides[1-side])sides[1-side]=chosen;
                        sides[side]=next;display();
                    });
                    const star=action('',()=>{
                        const k=id(chosen);
                        if(stars.has(k))stars.delete(k);else stars.add(k);
                        if(!write(key,[...stars].slice(-200)))hint.textContent='星标未能保存。';
                        for(const b of main.querySelectorAll('.jt2-star'))b.setAttribute('aria-pressed',String(stars.has(id(+b.dataset.index))));
                        for(const opt of main.querySelectorAll('option'))opt.textContent=label(+opt.value);
                    },'jt2-star jt2-icon','star');
                    star.dataset.index=chosen;star.setAttribute('aria-label','星标版本 '+(chosen+1));
                    star.setAttribute('aria-pressed',String(stars.has(id(chosen))));
                    head.append(select,star);
                    const preview=node('div','jt2-version-text',plain(versions[chosen])||'本条没有可预览的普通正文。');
                    preview.tabIndex=0;
                    const status=node('div','jt2-pick');
                    const use=action(chosen===sel?'使用中':'采用这个版本',async()=>{
                        if(busy||!enabled())return;
                        const now=ctx(),message=now.chat[n];
                        if(address()!==origin||now.chat.length!==n+1||message!==m||!valid(m)||
                            m.swipes.length!==versions.length||m.swipes[chosen]!==versions[chosen]||
                            !Number.isInteger(chosen)||chosen<0||chosen>=m.swipes.length||
                            m.swipe_id!==sel||m.mes!==versions[sel]||!byId('chat').querySelector(':scope>.mes[mesid="'+n+'"]')){
                            hint.textContent='回复已变动，请重新打开。';return;
                        }
                        if(generating()||byId('curEditTextarea')||!now.swipe?.to){hint.textContent='请等当前操作结束。';return}
                        busy=true;use.disabled=true;hint.textContent='正在切换…';
                        try{
                            // LEFT with an explicitly validated index cannot overswipe to generation.
                            await now.swipe.to(null,SWIPE_DIRECTION.LEFT,{message:m,forceMesId:n,forceSwipeId:chosen});
                            if(pop.active()!=='compare'||!main.contains(col))return;
                            if(m.swipe_id===chosen){pop.close();notify('已采用版本 '+(chosen+1))}
                            else hint.textContent='酒馆暂不允许切换，请检查原生滑动回复设置。';
                        }catch{hint.textContent='酒馆没有完成切换，请稍后再试。'}
                        finally{busy=false;use.disabled=false}
                    },chosen===sel?'jt2-link':'jt2-filled');
                    use.disabled=chosen===sel;
                    status.append(node('small','jt2-muted','约 '+analyze({mes:versions[chosen]},n).words+' 字'),use);
                    col.append(head,preview,status);main.append(col);
                }
            };
            display();
        });
    }
    return {open,available};
}
