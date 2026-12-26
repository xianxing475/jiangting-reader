// Paragraph spacing belongs to the rendered page. Keep the host's paragraphs,
// text nodes, line breaks, and UTF-16 offsets intact for selection and recall.
const attr='data-jt39-flow';
const inline=/^(?:Q|EM|STRONG|B|I|U|S|DEL|INS|MARK|SPAN|ABBR|CITE|A|TIME)$/;
const custom='[id],[style],[hidden],[inert],[aria-hidden=true],[role],[onclick],[contenteditable],[data-jt2-ignore],[data-jt35-source],[data-action],[data-icon],[tabindex]';
const ink=n=>/[^\s\u200b\u2060\ufeff]/u.test(n.data);
const plain=el=>(!el.hasAttribute('class')||el.tagName==='SPAN'&&el.className==='text_segment')&&!el.matches(custom);
export const gapNode=el=>el?.tagName==='SPAN'&&el.getAttribute(attr)==='space'&&!el.firstChild;
function release(el){
    // A streaming renderer may have repurposed a span. Never remove its contents.
    if(gapNode(el)&&el.attributes.length===1)el.remove();
    else el.removeAttribute(attr);
}

export function paragraphSpacing(){
    const rows=new Map();
    let blanks=new WeakSet();
    function noteText(n){
        const visible=ink(n);
        if(visible)blanks.delete(n);else blanks.add(n);
        return visible;
    }
    // Only a change from/to whitespace can turn an edge break into an
    // internal break. Ordinary streaming characters don't need a new scan.
    function textChanged(record){
        const n=record.target;
        if(record.type==='characterData')return blanks.has(n)===ink(n);
        const added=record.addedNodes,removed=record.removedNodes;
        if(added.length===1&&removed.length===1&&added[0].nodeType===3&&removed[0].nodeType===3)
            return noteText(added[0])!==ink(removed[0]);
        return true;
    }
    // A run contains only text-presence flags and references to actual BRs.
    // Reject the entire paragraph on encountering custom UI, media or code.
    function collect(n,out,depth=0){
        if(n.nodeType===3){
            if(noteText(n)&&out[out.length-1]!==true)out.push(true);
            return true;
        }
        if(n.nodeType===8||gapNode(n))return true;
        if(n.nodeType!==1||depth>32||!plain(n))return false;
        if(n.tagName==='BR'){out.push(n);return true}
        if(!inline.test(n.tagName))return false;
        if(n.tagName==='TIME'||n.tagName==='A'){
            if(n.firstElementChild)return false;
            out.push(true);return true;
        }
        for(const child of n.childNodes)if(!collect(child,out,depth+1))return false;
        return true;
    }
    function clearRow(row){
        const prev=rows.get(row);
        if(prev)for(const el of prev)release(el);
        rows.delete(row);
    }
    function apply(row,root){
        const previous=rows.get(row)||new Set(root.querySelectorAll('['+attr+']'));
        const next=new Set();
        function flag(el,kind){
            next.add(el);
            if(el.getAttribute(attr)!==kind)el.setAttribute(attr,kind);
        }
        function place(run){
            let written=false,pending=null;
            for(const item of run){
                if(item===true){
                    if(pending){
                        flag(pending,'break');
                        let space=pending.nextSibling;
                        if(!gapNode(space)){
                            space=document.createElement('span');
                            space.setAttribute(attr,'space');
                            pending.after(space);
                        }
                        next.add(space);pending=null;
                    }
                    written=true;
                }else if(!written||pending)flag(item,'trim');
                else pending=item;
            }
            if(pending)flag(pending,'trim');
        }
        // A block boundary already provides a line break. Only bare text
        // on both sides of a BR needs its own gap. Don't cross card edges.
        const blocks=[];
        let bare=[];
        function finishBare(atBoundary){
            if(!bare.length)return;
            if(bare.includes(true)){
                place(bare);blocks.push(true);
            }else if(!atBoundary&&blocks[blocks.length-1]!==null)place(bare);
            bare=[];
        }
        for(const child of Array.from(root.childNodes)){
            if(child.nodeType===1&&child.tagName==='P'&&plain(child)){
                const run=[];
                let valid=true;
                for(const n of child.childNodes)if(!collect(n,run)){valid=false;break}
                if(valid){
                    if(!run.includes(true)){flag(child,'blank');continue}
                    finishBare(false);
                    if(run.length>1)place(run);
                    blocks.push(child);continue;
                }
            }else{
                const start=bare.length;
                if(collect(child,bare))continue;
                bare.length=start;
            }
            finishBare(true);blocks.push(null);
        }
        finishBare(false);
        for(let i=0;i<blocks.length;i++){
            const p=blocks[i];
            if(!p||p===true)continue;
            // Exactly one side owns the space. Give it to the following P,
            // or the preceding P if the next run is bare text. Blank nodes
            // don't count when deciding which paragraph ends a reply.
            const prev=blocks[i-1],following=blocks[i+1];
            flag(p,'p'+(prev?' next':'')+(following?' more':'')+(following===true?' bare':''));
        }
        for(const el of previous)if(!next.has(el))release(el);
        if(next.size)rows.set(row,next);else rows.delete(row);
    }
    function clear(chat){
        for(const row of rows.keys())clearRow(row);
        // A host can clone the current message just before removing the reader.
        if(chat)for(const el of chat.querySelectorAll('['+attr+']'))release(el);
        blanks=new WeakSet();
    }
    return {apply,clearRow,clear,textChanged,has:row=>rows.has(row)};
}
