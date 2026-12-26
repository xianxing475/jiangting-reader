import {boundary} from './recall.js';
import {byId,ctx,bookKey,clamp,stamp,generating,read} from './state.js';
import {make,node,btn,icon} from './ui.js';
import {field,action} from './dialogs.js';

export function createExcerpts({prefs,listen,enabled,pop,composer,story,journal,notify,route}){
    const chat=byId('chat');
    const menu=make('div','jt2-excerpt',['copy','quote','mark','note','recall'].map((k,i)=>{
        const name=['复制','引用','收藏','批注','查前文'][i];
        return btn(k,name,icon(['copy','reply','bookmark','edit','search'][i],14)+name);
    }).join(''));
    const profile=node('button','jt36-person','人物');
    const echo=node('button','jt38-link','呼应');echo.type='button';echo.dataset.jt='echo38';echo.hidden=true;menu.append(echo);
    profile.dataset.jt='person';profile.hidden=true;menu.append(profile);
    menu.setAttribute('role','toolbar');menu.setAttribute('aria-label','选中文本操作');
    const key=()=>bookKey(prefs.scope,ctx());
    let showing=null,job=0,long=0,pressed=null,active=null,lastKey='',lastMode='',touch=false;
    const mode=()=>prefs.get().selectionMenu;
    const prose='#chat>.mes[is_system=false]>.mes_block>.mes_text';
    const banned='iframe,script,style,video,audio,canvas,svg,pre,code,a,textarea,button,label,summary,input,details,[contenteditable],[hidden],[aria-hidden=true],[data-jt2-ignore],[role=button],[onclick],.custom-drpg-action-head,.custom-drpg-result-content,.interactable,.mes_buttons,.mes_edit_buttons';
    const parent=n=>n?.nodeType===1?n:n?.parentElement;
    // Edge's automatic mini menu is independent of the contextmenu event.
    // Keep the browser's own selection mechanics, then retain the final range
    // as a CSS highlight for this mouse gesture only. Never wrap chat nodes.
    const edgeMouse=!!(window.CSS?.highlights&&window.Highlight&&
        (/Edg\//.test(navigator.userAgent)||navigator.userAgentData?.brands?.some(b=>b.brand==='Microsoft Edge')));
    const paintName='jt33-excerpt';
    let painted=null,dragging=false,shift=null,contextX=null;
    function unpaint(){
        if(!painted)return;
        if(CSS.highlights.get(paintName)===painted.mark)CSS.highlights.delete(paintName);
        painted=null;
    }
    function releaseSpace(){
        if(!shift)return;
        const {origin,at,book,padded}=shift;shift=null;
        const restore=book===key()&&Math.abs(chat.scrollTop-at)<1.5;
        if(padded){
            chat.removeAttribute('data-jt33-room');
            chat.style.removeProperty('--jt33-room');
        }
        if(restore)chat.scrollTo({top:origin,behavior:'instant'});
    }
    function hide(){
        unpaint();releaseSpace();contextX=null;showing=null;
        if(!menu.hidden)menu.hidden=true;clearTimeout(job);
    }
    // Keep the shared toolbar in its bottom row even if the reader picks
    // the line directly under it. Free just enough room for the selection
    // and touch handles. Only the very end of the chat needs extra padding.
    function makeRoom(range,y,top){
        const r=range.getBoundingClientRect();
        const dy=Math.ceil(r.bottom+(touch?36:12)-y);
        if(dy<=1||r.top-dy<top+3)return;
        shift??={origin:chat.scrollTop,book:key(),padded:false};
        const target=chat.scrollTop+dy;
        const extra=Math.ceil(target+chat.clientHeight-chat.scrollHeight);
        if(extra>0&&!shift.padded){
            const pad=parseFloat(getComputedStyle(chat).paddingBottom)||0;
            chat.style.setProperty('--jt33-room',pad+extra+1+'px');
            chat.setAttribute('data-jt33-room','');
            shift.padded=true;
        }
        chat.scrollTo({top:target,behavior:'instant'});
        shift.at=chat.scrollTop;
    }
    function containsPoint(range,e){
        return Array.from(range.getClientRects()).some(r=>e.clientX>=r.left-3&&e.clientX<=r.right+3&&
            e.clientY>=r.top-3&&e.clientY<=r.bottom+3);
    }
    function selection(){
        if(!enabled()||mode()==='native'||pop.active()||generating()||!key()||document.querySelector('dialog[open]'))return;
        const sel=getSelection(),native=sel?.rangeCount&&!sel.isCollapsed;
        const range=native?sel.getRangeAt(0):painted?.range;
        if(!range||range.collapsed||!range.commonAncestorContainer.isConnected)return;
        const a=parent(range.startContainer),b=parent(range.endContainer);
        if(!a||!b||a.closest(banned)||b.closest(banned))return;
        const text=a.closest(prose);
        if(!text||!text.contains(b))return;
        const message=text.closest('#chat>.mes'),id=+message.getAttribute('mesid');
        const quote=native?sel.toString().trim():painted.quote;
        if(!quote||!ctx().chat[id]||(!native&&(!valid(showing)||painted.message!==message)))return;
        return {range,a,text,message,id,quote};
    }
    function select(hit=selection()){
        if(!hit)return hide();
        const {range,a,message,id,quote}=hit;
        const r=range.getBoundingClientRect(),box=chat.getBoundingClientRect();
        if(!r.width||!r.height||r.bottom<box.top||r.top>box.bottom)return hide();
        showing={top:chat.scrollTop,edge:boundary(range,message),quote,at:id,key:key(),stamp:stamp(ctx().chat[id]),...journal.selectedAt(message,a)};
        profile.hidden=!story.person(quote);
        const stage=read(prefs.scope+'.scene38',{});
        echo.hidden=stage?.enabled===false||stage?.echoes===false||quote.length<3||quote.length>92||
            !!ctx().chat[id]?.is_user||!!ctx().chat[id]?.is_system;
        menu.classList.toggle('jt38-wide',!echo.hidden);
        menu.classList.toggle('jt36-has-person',!profile.hidden);
        journal.pause();menu.hidden=false;
        position(range,box);
    }
    function position(range,box){
        const view=window.visualViewport,x0=view?.offsetLeft||0,y0=view?.offsetTop||0;
        const left=Math.max(x0,box.left),right=Math.min(x0+(view?.width||innerWidth),box.right);
        let top=Math.max(y0,box.top),bottom=Math.min(y0+(view?.height||innerHeight),box.bottom);
        // ST themes may overlay the input, the reading bar or both on #chat.
        // Stay within the visible reading area even when a bar is floating.
        const visible=id=>{
            const el=byId(id);
            if(!el||!el.getClientRects().length)return;
            const r=el.getBoundingClientRect(),css=getComputedStyle(el);
            if(r.width&&r.height&&r.left<right&&r.right>left&&css.visibility==='visible'&&+css.opacity>0)return r;
        };
        for(const id of ['jt2-foot','form_sheld','send_form']){
            const r=visible(id);
            if(r&&r.top>=top&&r.top<bottom)bottom=r.top;
        }
        for(const id of ['top-settings-holder','top-bar']){
            const r=visible(id);
            if(r&&r.bottom>top&&r.bottom<bottom&&r.top<=top+24)top=r.bottom;
        }
        const lines=[...range.getClientRects()].filter(r=>r.height&&r.width&&r.top<bottom&&r.bottom>top&&r.right>left&&r.left<right);
        if(!lines.length||right-left<60)return hide();
        const both=mode()==='both';
        menu.dataset.placement=both?'bottom':'selection';
        menu.style.maxWidth=(right-left-12)+'px';
        menu.toggleAttribute('data-small',right-left<365);
        const w=menu.offsetWidth,h=menu.offsetHeight;
        const start=top+6,end=bottom-h-6;
        if(end<start)return hide();
        let center=(left+right)/2,y=bottom-h-(touch?18:16);
        if(both){
            makeRoom(range,y,top);
            // A deliberate desktop right click opens the much wider context
            // menu. Move along the same row until the pointer is back on
            // the page. A normal drag or long press always stays centered.
            if(contextX!=null){
                const x1=x0+(view?.width||innerWidth),mid=center-w/2;
                const before=contextX-30-w,after=contextX+30;
                // The browser does not expose the pop-up dimensions. Prefer
                // the near side of the pointer, allowing for a shadow.
                const x=before>=x0+6&&x1-contextX>=440?Math.min(mid,before):
                    after+w<=x1-6?Math.max(mid,after+(before<x0+6?410:0)):Math.min(mid,before);
                menu.style.left=clamp(x,x0+6,x1-w-6)+'px';
            }
        }else{
            const first=lines[0],last=lines.at(-1);
            const above=lines.reduce((a,r)=>Math.min(a,r.top),bottom)-h-(touch?14:10);
            const below=lines.reduce((a,r)=>Math.max(a,r.bottom),top)+(touch?34:12);
            const up=above>=start||(below>end&&start-above<=below-end);
            const anchor=up?first:last;
            center=(anchor.left+anchor.right)/2;
            y=up?above:below;
        }
        if(!both||contextX==null)menu.style.left=clamp(center-w/2,left+6,right-w-6)+'px';
        menu.style.top=clamp(y,start,end)+'px';
    }
    function valid(ref){
        return ref&&(!ref.key||ref.key===key())&&ctx().chat[ref.at]&&stamp(ctx().chat[ref.at])===ref.stamp;
    }
    function save(ref,note='',title=''){
        if(!valid(ref))throw Error('楼层已变动，请重新选取。');
        if(ref.quote.length>4000)throw Error('一次最多收藏 4000 字符，请缩小选区。');
        const name=title.trim()||ref.quote.replace(/\s+/g,' ').slice(0,44);
        journal.edit('marks',name,ref.uid||null,ref.at,{...ref,note});
    }
    function note(ref,draft){
        if(!valid(ref)){notify('原楼层已变动。');return}
        pop.open('note','摘录与批注',(main,end)=>{
            const source=node('blockquote','',ref.quote),text=field('写下此刻的想法…',draft?.note??(ref.note||''),1200,'textarea');
            const label=field('摘录名称',draft?.label||ref.title||ref.quote.replace(/\s+/g,' ').slice(0,44),72);
            const hint=node('small','jt2-muted','第 '+ref.at+' 层 · 仅保存在本机');
            const card=action('做纪念卡',()=>{
                const draft={label:label.value,note:text.value};
                route('postcard',{quote:ref.quote,back:()=>note(ref,draft)});
            },'jt2-link','brand');
            card.classList.add('jt34-make-card');
            main.append(label,source,card,text);
            end.append(hint,action('保存',()=>{
                try{save(ref,text.value,label.value);pop.close();notify('已存入本段聊天的书签')}
                catch(e){hint.textContent=e.message}
            },'jt2-filled'));
            return text;
        });
    }
    function finishDrag(e){
        if(!dragging||e.button!==0)return;
        dragging=false;clearTimeout(job);
        const hit=selection();if(!hit)return hide();
        if(edgeMouse&&mode()==='study'&&!touch){
            const range=hit.range.cloneRange(),mark=new Highlight(range);
            CSS.highlights.set(paintName,mark);
            painted={range,mark,quote:hit.quote,message:hit.message};
            getSelection().removeAllRanges();
            hit.range=range;
        }
        select(hit);
    }
    listen(document,'pointerup',finishDrag,{capture:true,passive:true});
    listen(document,'pointercancel',()=>{dragging=false},{capture:true,passive:true});
    listen(window,'blur',()=>{dragging=false;if(painted)hide()});
    listen(document,'copy',e=>{
        if(!painted||!showing||e.defaultPrevented||!e.clipboardData||!getSelection()?.isCollapsed||
            e.target.closest?.('input,textarea,[contenteditable]')||!selection())return;
        e.clipboardData.setData('text/plain',showing.quote);e.preventDefault();
    });
    listen(document,'contextmenu',e=>{
        if(!enabled()||mode()==='native'||!e.target.closest?.(prose)||e.target.closest(banned))return;
        const hit=selection();
        // Preserve links, native editing, cards and right-click with no selection.
        if(!hit||!hit.text.contains(e.target)||!hit.range.intersectsNode(e.target))return;
        if(!touch&&e.button===2&&(e.clientX||e.clientY)&&
            !containsPoint(hit.range,e))return;
        if(mode()==='study'&&e.cancelable){e.preventDefault();e.stopPropagation()}
        clearTimeout(job);
        // Android can dispatch twice while it resolves a word. Rendering
        // over the finger or scrolling on the first event cancels its own
        // menu. Wait for the last selectionchange in coexistence mode.
        if(mode()==='both'&&touch){job=setTimeout(select,150);return}
        if(mode()==='both'&&e.button===2&&e.clientX)contextX=e.clientX;
        select(hit);
    },{capture:true});
    listen(document,'pointermove',e=>{
        if(contextX==null||e.buttons||!showing||menu.contains(e.target))return;
        contextX=null;select();
    },{passive:true});
    listen(menu,'pointerdown',e=>e.preventDefault());
    listen(menu,'click',async e=>{
        const k=e.target.closest('button')?.dataset.jt;if(!k||!showing)return;
        e.stopPropagation();const r=showing;if(k!=='copy')hide();
        if(!valid(r)){hide();notify('楼层已变动，请重新选择。');return}
        if(k==='copy'){
            try{
                if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(r.quote);
                else if(!document.execCommand('copy'))throw Error();
                if(showing!==r)return;
                hide();notify('已复制选中文字');
            }catch{notify('请使用系统复制。');return}
        }else if(k==='mark'){
            try{save(r);notify('已收藏，可以在书签中查看')}
            catch(err){notify(err.message);return}
        }
        getSelection()?.removeAllRanges();
        if(k==='person')story.card(r.quote);
        if(k==='echo38')route('echo38',r);
        if(k==='note')note(r);
        if(k==='recall')route('recall',r);
        if(k==='quote'){route('close');composer.quote(r.quote)}
    });
    listen(document,'selectionchange',()=>{
        if(!enabled()||mode()==='native')return;
        if(active&&getSelection()?.toString())blur();
        clearTimeout(job);
        if(getSelection()?.isCollapsed){
            if(!painted&&!menu.contains(document.activeElement))hide();
            return;
        }
        unpaint();
        if(!dragging)job=setTimeout(select,touch&&mode()==='both'?150:120);
    });
    function blur(){active?.classList.remove('jt2-actions');active=null}
    function release(){clearTimeout(long);pressed=null}
    function reveal(m){blur();active=m;active.classList.add('jt2-actions')}
    listen(chat,'pointerdown',e=>{
        if(!enabled()||!e.isPrimary)return;
        touch=e.pointerType==='touch'||e.pointerType==='pen';
        if(!touch){
            dragging=e.button===0&&mode()!=='native'&&!!e.target.closest(prose)&&!e.target.closest(banned);
            return;
        }
        release();
        const m=e.target.closest('#chat>.mes[is_system=false]');
        if(m!==active)blur();
        if(!m||e.target.closest(banned)||!e.target.closest('.ch_name,.mesAvatarWrapper'))return;
        pressed={x:e.clientX,y:e.clientY};
        long=setTimeout(()=>{if(pressed&&m.isConnected&&!getSelection()?.toString())reveal(m)},440);
    },{passive:true});
    listen(chat,'pointermove',e=>{if(pressed&&Math.hypot(e.clientX-pressed.x,e.clientY-pressed.y)>9)release()},{passive:true});
    for(const ev of ['pointercancel','pointerup'])listen(chat,ev,release,{passive:true});
    listen(chat,'click',e=>{
        if(!enabled()||e.target.closest(banned)||!e.target.closest('.ch_name .name_text,.ch_name .timestamp'))return;
        const m=e.target.closest('#chat>.mes[is_system=false]');if(m)reveal(m);
    });
    listen(document,'pointerdown',e=>{
        const right=e.button===2&&showing&&selection();
        if(!menu.contains(e.target)&&!(right&&right.text.contains(e.target)&&
            !e.target.closest(banned)&&containsPoint(right.range,e)))hide();
        if(active&&!active.contains(e.target))blur();
    },{passive:true});
    listen(document,'keydown',e=>{
        if(e.key!=='Escape'||e.isComposing)return;
        if(showing&&!document.querySelector('dialog[open]')&&selection()){
            e.preventDefault();
            if(!painted)getSelection()?.removeAllRanges();
        }
        hide();blur();
    });
    listen(chat,'scroll',()=>{
        // A late scroll event can merely acknowledge the pre-selection
        // position (notably after the host textarea blurs). Trust movement.
        if(showing&&Math.abs(chat.scrollTop-(shift?.at??showing.top))>1.5)hide();
        if(pressed)release();
    },{passive:true});
    listen(window,'resize',()=>{if(showing)select()});
    listen(window.visualViewport,'resize',()=>{if(showing)select()});
    listen(window.visualViewport,'scroll',()=>{if(showing)select()});
    return {mount(){hide();lastKey=key();(byId('jt32-tools')||document.body).append(menu)},note,hide,
        sync(){
            if(lastKey!==key()||lastMode!==mode()){
                lastKey=key();lastMode=mode();hide();blur();
                document.body.toggleAttribute('data-jt33-callout',lastMode==='study');
            }
        },
        clear(){dragging=false;release();blur();hide();menu.remove();lastKey=lastMode='';document.body.removeAttribute('data-jt33-callout')}};
}
