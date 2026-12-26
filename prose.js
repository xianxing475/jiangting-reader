import {deferFrame,cancelWork,workStats} from './work.js';
import {createInk} from './ink.js';
import {paragraphSpacing,gapNode} from './paragraph-spacing.js';
/* 阅读层只接管普通正文的字形与段距。保留原节点、事件、角色卡 UI 与聊天原文。 */
const ai='.mes[is_user="false"][is_system="false"]:not(.smallSysMes)';
const player='.mes[is_user="true"][is_system="false"]:not(.smallSysMes)';
const content=':scope > .mes_block > .mes_text';
const attr='data-jt2-prose';
const skip='[data-jt2-ignore],[contenteditable]:not([contenteditable=false]),[data-icon],[data-action],[onclick],[role]:not([role=paragraph],[role=article],[role=document]),[tabindex]:not([tabindex="-1"])';
const closed=/^(?:IFRAME|OBJECT|EMBED|CANVAS|SVG|MATH|STYLE|SCRIPT|LINK|TEMPLATE|NOSCRIPT|VIDEO|PICTURE|AUDIO|DETAILS|SUMMARY|TABLE|FORM|BUTTON|INPUT|TEXTAREA|LABEL|PROGRESS|METER|SELECT|DIALOG|CODE|PRE|KBD|SAMP|H[1-6]|ASIDE|NAV|FIGURE|HEADER|FOOTER|MENU|TIME|RUBY|SMALL|SUP|SUB)$/;
const ui=/(?:^|[\s_-])(?:custom-drpg|fa[srlbd]?|icon\w*|material|emoji|hud|ui|mvu|stat(?:s|us)?|(?:status|stat|info|action|progress|health|hp|mp|exp)(?:bar|box|panel|card|wrap|list)|toolbar|badge|tag|chip|tabs?|btn|buttons?|action[s]?|choice[s]?|option[s]?|menu|controls?|progress|gauge|inventory|avatar|portrait|meta|widget|dashboard|meter|player|tooltip|hljs|katex|mathjax|mermaid|codemirror|reasoning|think(?:ing)?|jt2)(?:$|[\s_-])|状态栏?|按钮|选项|好感度|属性栏?|面板|进度条|物品栏|角色信息|背包/i;
const prose=/^(?:P|SPAN|DIV|SECTION|ARTICLE|BLOCKQUOTE|Q|EM|I|B|STRONG|U|S|DEL|INS|FONT|MARK|A|UL|OL|LI|MAIN|ABBR|CITE|BIG|CENTER|NARRATIVE|CONTENT|STORY|TEXT)$/;
const written=/(?:^|[\s_-])(?:text|novel|prose|message|story|dialog(?:ue)?|speech|narrat(?:ion|ive|or)|paragraph|content|quote)(?:$|[\s_-])|正文|旁白|对话/i;
const types={'font-family':'family','font-size':'size','line-height':'line','letter-spacing':'letter','font-weight':'weight'};
const marker=(tag)=>tag==='P'?'paragraph':tag==='STRONG'||tag==='B'?'bold':'text';
function nameOf(node){
    return (node.className+' '+node.id).replace(/([a-z])([A-Z])/g,'$1-$2');
}
function protect(el,tag,name){
    if(!(el instanceof HTMLElement)||closed.test(tag)||ui.test(name)||el.matches(skip))return true;
    const s=el.style;
    return /^(?:fixed|absolute|sticky)$/.test(s.position)||
        /(?:awesome|iconfont|material\s+(?:icons|symbols))/i.test(s.fontFamily);
}
// Inline !important outranks every author stylesheet. Change only the winning
// font longhands. Preserve the exact string, including shorthand and spacing.
function restore(el,item){
    if(!item)return;
    if(el.getAttribute('style')===item.applied)el.setAttribute('style',item.original);
    else for(const [prop,old,value] of item.edits){
        if(el.style.getPropertyValue(prop)===value&&el.style.getPropertyPriority(prop)==='important')
            el.style.setProperty(prop,old,'important');
    }
}
function resolve(el,kind,previous){
    if(previous&&el.getAttribute('style')===previous.applied)return previous;
    restore(el,previous);
    if(!el.hasAttribute('style')||!el.getAttribute('style').includes('!'))return null;
    const original=el.getAttribute('style'),edits=[];
    for(const [prop,key] of Object.entries(types)){
        if(prop==='font-weight'&&kind==='bold'||el.style.getPropertyPriority(prop)!=='important')continue;
        const before=el.style.getPropertyValue(prop),value='var(--jt2-'+key+')';
        if(before&&before!==value){el.style.setProperty(prop,value,'important');edits.push([prop,before,value])}
    }
    return edits.length?{original,edits,applied:el.getAttribute('style')}:null;
}
export function createProse(chat,currentChat=()=>chat,streamChapter){
    // Only inline !important conflicts need a reversible record. A token lets a
    // cloned message recover its own original without trusting CSS from data-*.
    const tracked=new Map(),dirty=new Set(),blocked=new WeakSet(),inline=new Map();
    const fragments=new Set(),stats=workStats(),spacing=paragraphSpacing(),ink=createInk(chat);
    const owns=row=>tracked.has(row)||spacing.has(row)||ink.owns(row);
    // Native player messages share paragraph spacing only. Leave both their
    // typography and the user side of third-party layouts untouched.
    const eligible=row=>row.matches(ai)||row.matches(player)&&document.body.classList.contains('jt2-active');
    let mode='',frame=0,sequence=0,lastEager=-Infinity;
    function restoreCopy(el){
        const token=el.dataset.jt2Inline,record=token&&inline.get(token);
        if(!record||el===record.el||el.getAttribute('style')!==record.item.applied)return;
        restore(el,record.item);delete el.dataset.jt2Inline;el.removeAttribute(attr);
    }
    function annotate(el,kind,old){
        if(!old&&el.hasAttribute('data-jt2-inline'))restoreCopy(el);
        if(el.getAttribute(attr)!==kind)el.setAttribute(attr,kind);
        const item=resolve(el,kind,old);
        if(old&&old!==item){inline.delete(old.token);delete el.dataset.jt2Inline}
        if(item&&item!==old){
            item.token=String(++sequence);el.dataset.jt2Inline=item.token;
            inline.set(item.token,{el,item});
        }
        return item;
    }
    function forget(el,record){
        if(record){inline.delete(record.token);delete el.dataset.jt2Inline;restore(el,record)}
        el.removeAttribute(attr);
        if(fragments.delete(el))el.replaceWith(...el.childNodes);
    }
    // Book priority only. A bare text node and a HUD inside one styled wrapper
    // cannot use different inherited fonts. Keep the actual Text node and
    // its siblings alive, and undo the temporary inline span on exit.
    function directText(el,next){
        for(const child of Array.from(el.childNodes)){
            if(child.nodeType!==Node.TEXT_NODE||!child.data.trim())continue;
            const span=document.createElement('span');
            span.dataset.jt2Fragment='text';
            fragments.add(span);child.before(span);span.append(child);
            next.set(span,annotate(span,'text',null));
        }
    }
    function clearType(row){
        const old=tracked.get(row);
        if(old)for(const [el,record] of old)forget(el,record);
        tracked.delete(row);
    }
    function clearRow(row){
        clearType(row);spacing.clearRow(row);ink.release(row);
    }
    function scan(row){
        if(row.parentElement!==chat||!eligible(row)){clearRow(row);return}
        const root=row.querySelector(content),old=tracked.get(row),next=new Map();
        if(!root||root.matches(skip)){clearRow(row);return}
        ink.queue(row);
        if(!row.matches(ai)){
            clearType(row);spacing.apply(row,root);return;
        }
        // A mixed container is never used to style its protected descendants.
        // Sibling paragraphs still opt in independently.
        function visit(el,depth,layout=false){
            const tag=el.tagName;
            if(tag==='BR'||tag==='WBR'||gapNode(el))return true;
            if(depth>48||tag==='IMG'||tag==='HR')return false;
            // Most ordinary chat paragraphs contain no metadata or controls.
            if(tag==='P'&&!el.firstElementChild&&el.attributes.length===
                Number(el.hasAttribute(attr))+Number(el.hasAttribute('data-jt39-flow'))+Number(el.hasAttribute('data-jt39-ink'))){
                blocked.delete(el);
                if(el.getAttribute(attr)!=='paragraph')el.setAttribute(attr,'paragraph');
                const previous=old?.get(el);
                if(previous){inline.delete(previous.token);delete el.dataset.jt2Inline}
                next.set(el,null);return true;
            }
            const name=el===root||(!el.id&&!el.className)?'':nameOf(el);
            const excluded=el!==root&&protect(el,tag,name);
            if(excluded){blocked.add(el);return false}
            blocked.delete(el);
            const named=written.test(name);
            if(mode==='smart'&&el!==root&&!prose.test(tag)&&!named)return false;
            if(el!==root){
                if(named||tag==='P'||tag==='ARTICLE'||tag==='BLOCKQUOTE')layout=false;
                const s=el.style;
                if(!named&&(/^(?:inline-)?(?:flex|grid)$/.test(s.display)||
                    mode==='smart'&&tag==='DIV'&&(s.border||s.background||s.boxShadow||s.borderRadius)))layout=true;
            }
            let pure=!layout;
            for(let child=el.firstElementChild;child;child=child.nextElementSibling)
                if(!visit(child,depth+1,layout))pure=false;
            if(pure){
                if(mode==='book'&&tag==='SPAN'&&el.dataset.jt2Fragment==='text'&&el.hasAttribute(attr))fragments.add(el);
                next.set(el,annotate(el,marker(tag),old?.get(el)));
            }else if(mode==='book'&&!layout&&el!==root&&(named||/^(?:DIV|ARTICLE|SECTION|P|SPAN|BLOCKQUOTE|FONT)$/.test(tag))){
                directText(el,next);
            }
            return pure;
        }
        visit(root,0);
        if(old)for(const [el,record] of old)if(!next.has(el))forget(el,record);
        if(next.size)tracked.set(row,next);else tracked.delete(row);
        spacing.apply(row,root);
    }
    function queue(node){
        if(node?.nodeType!==1)return;
        if(node.parentElement===chat&&(owns(node)||eligible(node)))dirty.add(node);
    }
    function collect(changes,plan=true){
        let mounted=false;
        for(const m of changes){
            if(m.attributeName==='data-jt38-voice'){ink.voices(m.target);continue}
            const textChange=m.type==='characterData';
            if(textChange&&!spacing.textChanged(m))continue;
            const el=textChange?m.target.parentElement:m.target;
            if(!el)continue;
            if(el===chat){
                if(m.type==='childList'){
                    for(const node of m.addedNodes){
                        queue(node);
                        if(!mounted&&dirty.has(node)&&!owns(node))mounted=true;
                    }
                    for(const node of m.removedNodes)if(owns(node))dirty.add(node);
                }
                continue;
            }
            if(el.parentElement===chat){
                if(m.type==='childList'){
                    // Margin and fold controls are siblings of the actual message.
                    const block=n=>n.nodeType===1&&n.classList.contains('mes_block');
                    if(Array.prototype.some.call(m.addedNodes,block)||Array.prototype.some.call(m.removedNodes,block))queue(el);
                }else if(m.attributeName==='is_user'||m.attributeName==='is_system'||
                    m.attributeName==='class'&&(eligible(el)!==owns(el)))queue(el);
                continue;
            }
            if(m.type==='childList'&&(mode!=='book'||el.hasAttribute(attr))&&!Array.prototype.some.call(m.addedNodes,n=>n.nodeType===1)&&
               !Array.prototype.some.call(m.removedNodes,n=>n.nodeType===1)&&!spacing.textChanged(m))continue;
            const text=el.closest('.mes_text');
            if(text){
                // Ignore ticking clocks, animating panels and status meters.
                let p=m.type==='attributes'?el.parentElement:el;
                while(p&&p!==text&&!blocked.has(p))p=p.parentElement;
                if(p&&p!==text)continue;
                if(m.attributeName==='style'&&blocked.has(el)&&protect(el,el.tagName,nameOf(el)))continue;
                queue(text.parentElement?.parentElement);
            }
            else if(el.classList.contains('mes_block')&&m.type==='childList')queue(el.parentElement);
        }
        if(!plan||!dirty.size)return;
        // ST replaces the streaming paragraph or strips attributes in
        // morphdom. Restore its typography in this microtask, before paint.
        // Do not rescan the rest of the chat at token frequency.
        const tail=chat.lastElementChild;
        if(dirty.has(tail)&&tail.matches(ai)&&(document.body.dataset.generating==='true'||
            document.body.classList.contains('jt2-working'))){
            dirty.delete(tail);
            observer.disconnect();
            const start=performance.now();
            try{scan(tail);streamChapter?.(tail)}
            finally{stats.record(1,start);watch()}
        }
        if(!dirty.size||frame)return;
        // A newly inserted short history otherwise paints once with the
        // host's layout and a second time with reading styles. No geometry
        // reads here. Continuous streams and bulk loads keep the frame budget.
        if(mounted&&mode==='smart'&&dirty.size<=4&&performance.now()-lastEager>20){
            lastEager=performance.now();flush();
        }else frame=deferFrame(flush);
    }
    const observer=new MutationObserver(records=>collect(records));
    const watch=()=>observer.observe(chat,{childList:true,subtree:true,attributes:true,characterData:true,
        attributeFilter:[attr,'data-jt38-voice','color','data-jt39-flow','data-jt35-source','is_user','is_system','class','style','data-jt2-ignore',
            'role','contenteditable','data-icon','data-action','tabindex','id','hidden','inert','aria-hidden','onclick']});
    function flush(){
        frame=0;
        const waiting=observer.takeRecords();
        if(waiting.length)collect(waiting,false);
        // Keep a row atomic. Yield between rows when a large history is mounted.
        observer.disconnect();
        const start=performance.now();let count=0;
        try{
            for(const row of dirty){
                dirty.delete(row);
                if(row.parentElement===chat)scan(row);else clearRow(row);
                count++;
                if(dirty.size&&performance.now()-start>=7)break;
            }
        }finally{
            stats.record(count,start);
            if(mode&&mode!=='card'){
                watch();
                if(dirty.size)frame=deferFrame(flush);
            }
        }
    }
    function clear(){
        observer.disconnect();cancelWork(frame);frame=0;dirty.clear();
        if(inline.size||fragments.size){
            const fresh=currentChat();
            if(fresh)for(const el of fresh.querySelectorAll('[data-jt2-inline]'))restoreCopy(el);
            if(fresh&&fragments.size)for(const el of fresh.querySelectorAll('span[data-jt2-fragment=text][data-jt2-prose]')){
                if(!fragments.has(el))el.replaceWith(...el.childNodes);
            }
        }
        for(const row of tracked.keys())clearType(row);
        ink.clear();spacing.clear(currentChat());
        inline.clear();fragments.clear();
        mode='';
    }
    function sync(next,layout){
        if(next===mode){ink.sync(layout);return}
        clear();mode=next;
        if(mode==='card')return;
        ink.sync(layout);
        for(let row=chat.lastElementChild;row;row=row.previousElementSibling)queue(row);
        flush();
    }
    return {sync,clear,metrics:stats.read};
}
