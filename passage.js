// Read-only coordinates for ordinary rendered prose. Nothing here adds wrappers,
// changes a selection or reads a card's raw message, HTML or hidden fields.
import {hash,clamp,ctx,transcript} from './state.js';

export const bodyText=':scope > .mes_block > .mes_text';
export const blocks=':is(h1,h2,h3,h4,p,blockquote,ul,ol):not([class],[style])';
const forbidden='[hidden],[inert],[aria-hidden=true],[data-jt2-ignore],[contenteditable],[onclick],[role=button],[data-action],.smallSysMes';
const permitted=':is(em,i,b,strong,br,q,u,s,del,ins,mark,span,li,p):not([class],[style],[id])';
export const signature=el=>hash(el.tagName+'#'+el.textContent.trim().slice(0,80));
export function version(m){
    return m?.swipes?.length>1||Number(m?.swipe_id)>0?Number(m.swipe_id)||0:0;
}
export function ordinary(p,visible=true,fold=null){
    if(!p?.matches(blocks)||!p.parentElement?.matches('.mes_text')||
        p.querySelector(':not('+permitted+'),[is_system=true],'+forbidden))return false;
    const excluded=p.closest(forbidden);
    if(excluded&&(!fold||excluded!==fold||!fold.matches('#chat>.mes[mesid]:is([hidden],[aria-hidden=true])')||
        fold.matches('[inert],[data-jt2-ignore],[contenteditable],[onclick],[role=button],[data-action],.smallSysMes')))return false;
    // /hide excludes an entire turn from the prompt, without necessarily
    // concealing its rendered prose. Keep all block-level protections.
    const system=p.closest('[is_system=true]');
    if(system&&(!system.matches('#chat>.mes[mesid]')||!transcript(ctx().chat[Number(system.getAttribute('mesid'))])))return false;
    if(!visible)return true;
    if(!p.getClientRects().length)return false;
    if(p.checkVisibility&&!p.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
    const css=getComputedStyle(p);
    if(css.visibility!=='visible'||+css.opacity===0||parseFloat(css.fontSize)<1)return false;
    for(const child of p.querySelectorAll(':not(br,span[data-jt39-flow="space"]:empty)')){
        if(child.checkVisibility?!child.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):
            !child.getClientRects().length||getComputedStyle(child).visibility!=='visible')return false;
    }
    return true;
}
// Only the row itself may be folded for local history. Never override a
// card's own hidden elements, render raw mes text, or unhide a host row.
export function historyText(p,row){
    if(p.hasAttribute('data-jt35-source'))return '';
    const folded=row.hidden||row.getAttribute('aria-hidden')==='true'||!row.offsetHeight;
    if(!ordinary(p,!folded,folded?row:null))return '';
    if(folded){
        for(const el of [p.parentElement.parentElement,p.parentElement,p,...p.querySelectorAll(':not(br,span[data-jt39-flow="space"]:empty)')]){
            if(!el||!row.contains(el))return '';
            const css=getComputedStyle(el);
            if(css.display==='none'||css.visibility!=='visible'||css.contentVisibility==='hidden'||
                !+css.opacity||parseFloat(css.fontSize)<1)return '';
        }
    }
    return wordsOf(p).text.trim();
}
// Text-node offsets are always UTF-16, like Range and String.indexOf. Virtual
// line breaks count as a separator, so two words across <br> cannot fuse.
export function wordsOf(p){
    const tree=document.createTreeWalker(p,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    const runs=[];
    let n,text='';
    while((n=tree.nextNode())){
        if(n.nodeType===Node.TEXT_NODE&&n.length){
            runs.push({node:n,start:text.length,end:text.length+n.length});text+=n.data;
        }else if(n.nodeName==='BR')text+='\n';
    }
    function offset(node,index){
        if(node.nodeType===Node.TEXT_NODE){
            const run=runs.find(r=>r.node===node);
            return run?run.start+index:-1;
        }
        if(!p.contains(node))return -1;
        const r=document.createRange();r.setStart(node,index);r.collapse(true);
        for(const v of runs)if(r.comparePoint(v.node,0)>=0)return v.start;
        return text.length;
    }
    function range(a,b){
        if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>=b||b>text.length)return;
        const x=runs.find(r=>r.end>a),y=runs.find(r=>r.end>=b);
        if(!x||!y||x.start>=b||y.start>=b)return;
        const r=document.createRange();
        r.setStart(x.node,Math.max(0,a-x.start));r.setEnd(y.node,b-y.start);
        return r;
    }
    function glyph(i){
        if(/[\uDC00-\uDFFF]/.test(text[i])&&i>0)i--;
        return range(i,i+(text.codePointAt(i)>65535?2:1))?.getBoundingClientRect();
    }
    // Find a line with logarithmic probes. Called after a scroll settles,
    // never for each pixel or each message in the chat.
    function line(y){
        let a=0,b=text.length;
        while(a<b){
            const m=(a+b)>>1;
            let i=m;
            while(i<b&&/\s/.test(text[i]))i++;
            const r=i<b&&glyph(i);
            if(!r||r.bottom>y)b=m;
            else a=i+1;
        }
        while(a<text.length&&/\s/.test(text[a]))a++;
        if(a>=text.length)return;
        if(a&&/[\uDC00-\uDFFF]/.test(text[a]))a--;
        const r=glyph(a);
        if(r?.height)return {at:a,top:r.top,height:r.height};
    }
    return {text,offset,range,line,glyph};
}
function nearby(text,i){return hash(text.slice(Math.max(0,i-18),i+30))}
export function pointAt(p,y){
    if(!ordinary(p,false))return;
    const w=wordsOf(p),spot=w.line(y);
    if(!spot)return;
    const {at,top,height}=spot;
    return {at,check:nearby(w.text,at),lead:clamp((top-y)/height,-1,4)};
}
export function textPoint(p,spot){
    if(!Number.isSafeInteger(spot?.at)||spot.at<0||!ordinary(p,false))return;
    const w=wordsOf(p),i=spot.at;
    if(i>=w.text.length||spot.check!==nearby(w.text,i))return;
    const r=w.glyph(i);
    if(!r?.height)return;
    let a=i,b=i;
    while(a>0&&i-a<55&&!/[。！？!?\n；…]/.test(w.text[a-1]))a--;
    while(b<w.text.length&&b-i<95&&!/[。！？!?\n；…]/.test(w.text[b++])){}
    while(b<w.text.length&&/[”’」』…]/.test(w.text[b]))b++;
    return {top:r.top,height:r.height,lead:Number.isFinite(spot.lead)?clamp(spot.lead,-1,4):0,range:w.range(a,b)};
}
export function segmentOf(p,at,length=1){
    const w=wordsOf(p);
    if(!Number.isSafeInteger(at)||at<0||at>=w.text.length)return;
    const i=Array.prototype.indexOf.call(p.parentElement.children,p);
    return {i,key:signature(p),offset:0,point:{at,check:nearby(w.text,at),lead:0},length};
}

// Cut history at the first visible line, even between paragraphs or cards.
export function earlierBoundary(chat,at){
    const root=chat.querySelector(':scope>.mes[mesid="'+at.id+'"]')?.querySelector(bodyText);
    if(!root)return;
    const top=chat.getBoundingClientRect().top;
    let lo=0,hi=root.children.length;
    while(lo<hi){
        const m=(lo+hi)>>1;
        if(root.children[m].getBoundingClientRect().bottom<=top)lo=m+1;
        else hi=m;
    }
    const p=root.children[lo];
    if(p&&p.getBoundingClientRect().top<top&&ordinary(p)){
        return {i:lo,at:wordsOf(p).line(top)?.at||0};
    }
    return {i:lo,at:0};
}
// Copy only temporary text and emphasis, never markup or attributes.
export function visibleStory(chat){
    if(!chat)return;
    const box=chat.getBoundingClientRect(),view=window.visualViewport;
    const top=Math.max(box.top,view?.offsetTop||0);
    let bottom=Math.min(box.bottom,(view?.height||innerHeight)+(view?.offsetTop||0));
    for(const id of ['jt2-foot','form_sheld','send_form']){
        const el=document.getElementById(id),r=el?.getBoundingClientRect();
        if(r?.height&&r.width&&r.top>top&&r.top<bottom&&getComputedStyle(el).visibility==='visible')bottom=r.top;
    }
    if(bottom-top<20)return;
    const lines=[];
    let left=188,number;
    const start=children=>{
        let i=0,j=children.length;
        while(i<j){
            const mid=i+j>>1;
            if(children[mid].getBoundingClientRect().bottom<=top)i=mid+1;else j=mid;
        }
        return i;
    };
    for(let i=start(chat.children);i<chat.children.length&&left>8&&lines.length<3;i++){
        const row=chat.children[i];
        if(row.getBoundingClientRect().top>=bottom)break;
        if(!row.matches('.mes[mesid][is_user=false][is_system=false]'))continue;
        const root=row.querySelector(bodyText);
        if(!root)continue;
        for(let j=start(root.children);j<root.children.length&&left>8&&lines.length<3;j++){
            const p=root.children[j],r=p.getBoundingClientRect();
            if(r.top>bottom)break;
            if(!p.matches('p,blockquote')||r.bottom<=top||!ordinary(p))continue;
            const w=wordsOf(p),first=w.line(top);
            if(!first)continue;
            let a=first.at,b=Math.min(w.text.length,a+left);
            if(r.bottom>bottom)b=Math.min(b,w.line(bottom)?.at??w.text.length);
            if(a>=b)continue;
            if(/[\uDC00-\uDFFF]/.test(w.text[b]))b--;
            const selected=w.range(a,b);
            if(!selected)continue;
            const fragment=selected.cloneContents();
            let pieces=[];
            // Keep the live reading sample in step with the rendered paragraph
            // boundaries, including Markdown that used a single BR.
            const finishLine=()=>{
                if(lines.length<3&&pieces.some(([,s])=>/[^\s\u200b\u2060\ufeff]/u.test(s)))lines.push(pieces);
                pieces=[];
            };
            if(a)pieces.push(['','…']);
            const parse=(n,role='')=>{
                if(n.nodeType===Node.TEXT_NODE){pieces.push([role,n.data]);return}
                const tag=n.nodeName==='Q'?'q':/^(?:I|EM)$/.test(n.nodeName)?'em':role;
                if(n.nodeName==='BR'){
                    if(n.dataset.jt39Flow==='break')finishLine();
                    else if(n.dataset.jt39Flow!=='trim')pieces.push(['',' ']);
                }else for(const child of n.childNodes)parse(child,tag);
            };
            const tag=selected.commonAncestorContainer.parentElement?.closest('q,em,i')?.tagName;
            parse(fragment,tag==='Q'?'q':tag?'em':'');
            if(b<w.text.length)pieces.push(['','…']);
            finishLine();number??=Number(row.getAttribute('mesid'));left-=b-a;
        }
    }
    if(lines.length)return {lines,number};
}

export function flashRange(){
    const name='jt34-arrival';
    let mark,timer;
    function clear(){
        clearTimeout(timer);
        if(mark&&window.CSS?.highlights?.get(name)===mark)CSS.highlights.delete(name);
        mark=null;
    }
    return {clear,show(range){
        clear();
        if(!range||range.collapsed||!window.CSS?.highlights||!window.Highlight)return false;
        mark=new Highlight(range);CSS.highlights.set(name,mark);
        timer=setTimeout(clear,2000);return true;
    }};
}
