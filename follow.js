import {byId,ctx,stamp,bookKey,generating} from './state.js';
import {bodyText,ordinary,wordsOf,segmentOf,version} from './passage.js';

// Track a reading interruption only while the host is generating. ST resets its
// own scroll lock after inserting a streaming row. Yield to that implementation
// except for a jump to the very end that the reader did not initiate.
export function createFollow({prefs,listen,on,enabled,journal,surface}){
    const chat=byId('chat'),area=byId('send_textarea');
    const session=()=>bookKey(prefs.scope,ctx());
    const distance=()=>chat.scrollHeight-chat.clientHeight-chat.scrollTop;
    const active=()=>enabled()&&prefs.get().smartFollow;
    const end=id=>chat.querySelector(':scope>.mes[mesid="'+Number(id)+'"]')?.querySelector(bodyText);
    const code=m=>stamp(m)+'/'+version(m);
    let state=null,wait=null,last=null,reopen=null,after=0,writing=false;
    function clean(){
        chat.removeEventListener('scroll',guard);
        state=null;wait=null;last=null;
        chat.classList.remove('jt34-guard');
    }
    function reset(){
        clean();clearTimeout(after);reopen=null;writing=false;
    }
    function capture(){
        if(!active()||!session())return;
        wait={key:session(),time:performance.now(),top:chat.scrollTop,away:distance()>6};
    }
    listen(byId('send_but'),'pointerdown',capture,{passive:true,capture:true});
    listen(area,'keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing)capture()},{capture:true});
    // A continuation adds text to an existing paragraph. Remember the last
    // visible text boundary, never the continuation, draft or prompt itself.
    function cut(id,visible=false){
        const root=end(id);
        if(!root)return null;
        const box=chat.getBoundingClientRect();
        let y=box.bottom;
        if(visible)for(const name of ['jt2-foot','form_sheld','send_form']){
            const r=byId(name)?.getBoundingClientRect();
            if(r?.width&&r.height&&r.top>box.top&&r.top<y)y=r.top;
        }
        let i=root.children.length-1;
        if(visible){
            let a=0,b=i+1;
            while(a<b){
                const m=a+b>>1;
                if(root.children[m].getBoundingClientRect().top<y)a=m+1;else b=m;
            }
            i=a-1;
        }
        if(i<0)return {i:0,at:0};
        const el=root.children[i];
        if(!ordinary(el))return {i:i+1,at:0};
        const w=wordsOf(el);
        return {i,at:visible?w.line(y)?.at??w.text.length:w.text.length};
    }
    function locate(row,spot){
        const root=row?.querySelector(bodyText);
        if(!root||!spot)return;
        for(let i=spot.i;i<root.children.length;i++){
            const p=root.children[i];
            if(!ordinary(p))continue;
            const w=wordsOf(p);
            let at=i===spot.i?spot.at:0;
            while(at<w.text.length&&/\s/.test(w.text[at]))at++;
            if(at<w.text.length)return segmentOf(p,at,Math.min(24,w.text.length-at));
        }
    }
    function hold(){
        if(!state||state.held)return;
        state.held=true;state.top=chat.scrollTop;
        if(state.id==null){
            const rows=ctx().chat,m=rows.at(-1);
            if(m&&!m.is_user&&!m.is_system&&(rows.length>state.count||state.replace))state.id=rows.length-1;
        }
        if(state.id!=null&&!state.unread){
            state.unread={id:state.id,spot:cut(state.id,true)};
        }
        chat.classList.add('jt34-guard');
    }
    function gesture(direction){
        if(!state)return;
        if(direction<0)hold();
        state.direction=direction;
        state.allow=performance.now()+500;
    }
    function guard(){
        if(!state||!enabled())return;
        if(!prefs.get().smartFollow||state.key!==session()){clean();return}
        const gap=distance(),top=chat.scrollTop;
        if(!state.held){
            if(gap>5&&top<state.top-1)hold();
            state.top=top;return;
        }
        if(gap>4){
            state.top=top;return;
        }
        if(state.direction>0&&state.allow>performance.now()&&getSelection()?.isCollapsed){
            state.held=false;state.unread=null;state.top=top;
            chat.classList.remove('jt34-guard');return;
        }
        if(top>state.top+2&&state.top>=0&&ctx().powerUserSettings?.auto_scroll_chat_to_bottom!==false){
            chat.scrollTo({top:state.top,behavior:'instant'});
        }
    }
    listen(chat,'wheel',e=>{if(e.deltaY)gesture(Math.sign(e.deltaY))},{passive:true});
    listen(chat,'pointerdown',e=>{
        if(!state)return;
        last=e.clientY;
        if(e.pointerType==='mouse'&&e.clientX>=chat.getBoundingClientRect().right-16)gesture(1);
        else hold();
    },{passive:true});
    listen(chat,'touchstart',e=>{if(state)last=e.touches[0]?.clientY},{passive:true});
    listen(chat,'touchmove',e=>{
        const y=e.touches[0]?.clientY;
        if(state&&last!=null&&Math.abs(y-last)>2){gesture(Math.sign(last-y));last=y}
    },{passive:true});
    listen(document,'keydown',e=>{
        if(!state||e.isComposing||e.target.closest?.('input,textarea,[contenteditable]'))return;
        if(['PageUp','ArrowUp','Home'].includes(e.key))gesture(-1);
        if(['End','PageDown','ArrowDown',' '].includes(e.key))gesture(1);
    });
    listen(document,'selectionchange',()=>{
        if(!state)return;
        const selected=getSelection();
        if(selected&&!selected.isCollapsed&&chat.contains(selected.anchorNode)){gesture(-1);hold()}
    });
    function cancel(){clearTimeout(after);reopen=null}
    listen(area,'compositionstart',()=>{writing=true;cancel()});
    listen(area,'compositionend',()=>{writing=false});
    listen(area,'input',()=>{if(area.value)cancel()});
    listen(area,'pointerdown',cancel);
    function prepare(){
        if(!enabled()||!surface.focused||!prefs.get().quietWrite||!session()||writing)return;
        reopen=session();
        if(!area.value&&surface.peek)surface.showForm(false);
    }
    function started(type){
        prepare();
        const n=ctx().chat.length-1;
        const before=wait&&wait.key===session()&&performance.now()-wait.time<3500?wait:null;
        clean();
        if(!active()||!session()||ctx().powerUserSettings?.waifuMode)return;
        const selected=getSelection();
        const held=(before?before.away:distance()>6)||!!(selected&&!selected.isCollapsed&&chat.contains(selected.anchorNode));
        const more=type==='continue'&&n>=0;
        state={top:before?.top??chat.scrollTop,key:session(),held,count:n+1,replace:type==='swipe'||type==='regenerate',direction:0,allow:0,
            id:more?n:null,unread:held&&more?{id:n,spot:cut(n)}:null};
        chat.classList.toggle('jt34-guard',held);
        chat.addEventListener('scroll',guard,{passive:true});
        if(held)guard();
    }
    function received(id){
        if(!state||state.key!==session())return;
        state.id=id;
        if(state.held&&!state.unread)state.unread={id,spot:null};
    }
    function finish(stopped){
        if(state?.held&&!state.unread&&state.key===session()){
            const n=ctx().chat.length-1;
            if(n>=state.count||state.replace)received(n);
        }
        const pending=state?.held&&state.unread;
        const valid=pending&&ctx().chat[pending.id];
        const result=valid?{...pending,code:code(valid)}:null;
        clean();
        const target=reopen;reopen=null;
        clearTimeout(after);
        if(target&&!stopped){
            const retry=tries=>{
                if(!enabled()||!prefs.get().quietWrite||target!==session()||area.value||writing||
                    document.querySelector('dialog[open],#chat .edit_textarea,#jt2-panel:not([hidden])'))return;
                if(generating()){
                    if(tries>0)after=setTimeout(()=>retry(tries-1),140);
                    return;
                }
                const at=journal.changingLayout();
                if(!surface.focused)surface.restore();
                if(surface.focused&&surface.peek)surface.showForm(false);
                at?.apply();
            };
            after=setTimeout(()=>retry(5),120);
        }
        return result;
    }
    function jump(info){
        if(!info||code(ctx().chat[info.id])!==info.code)return false;
        const opts=info.spot&&locate(end(info.id)?.closest('.mes'),info.spot);
        void journal.jump(info.id,opts?{segment:opts,focusText:true,verify:m=>code(m)===info.code}:{});
        return true;
    }
    on('CHAT_CHANGED',reset);
    on('MESSAGE_SENT',prepare);
    return {started,received,finish,reset,jump,prepare,cancel};
}
