// Read raw messages without attaching markup, resolving URLs or invoking custom
// elements. Use an explicit stack for nested cards. An unclosed private block
// discards the remainder rather than leaking its text into a model request.
const reserved=new Set(('script style iframe think thinking reasoning simple_thinking dream_scene dream_parallel_event dream_rpg details pre code svg canvas form select button statusbar status_bar status updatevariable variableupdate statebar metadata summary template noscript object textarea').split(' '));
const single=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const invisible=/(?:^|\s)(?:hidden|inert|data-jt2-ignore)(?:\s|=|$)|\baria-hidden\s*=\s*["']?true\b|(?:display\s*:\s*none|visibility\s*:\s*hidden)|\b(?:class|id)\s*=\s*["']?[^"'<>]*(?:status-?bar|status_bar|status[_-]?panel|hud\b|\bmvu\b|custom-dream-scene-bar|状态栏)/i;

function noFences(value){
    if(!value.includes('~~~')&&!value.includes(String.fromCharCode(96).repeat(3)))return value;
    let fence='',size=0;
    return value.split('\n').map(line=>{
        const code=/^[ \t]*(\x60{3,}|~{3,})(.*)$/.exec(line);
        if(fence){
            if(code&&code[1][0]===fence&&code[1].length>=size&&!code[2].trim())fence='';
            return '';
        }
        if(!code)return line;
        fence=code[1][0];size=code[1].length;return '';
    }).join('\n');
}
export function stripExtras(value){
    let s=noFences(value.replace(/<!--[\s\S]*?(?:-->|$)/g,'\n'));
    if(s.includes('<')){
        const tag=/<(\/?)([A-Za-z][\w:.-]*)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>/g;
        const stack=[],out=[];
        let cursor=0;
        for(let hit;(hit=tag.exec(s));){
            const [,closing,raw,attrs]=hit,name=raw.toLowerCase();
            if(!stack.length)out.push(s.slice(cursor,hit.index));
            cursor=tag.lastIndex;
            const block=/^(?:h[1-6]|p|div|section|article|blockquote|li|br|hr)$/.test(name);
            if(stack.length){
                if(closing&&stack.at(-1)===name)stack.pop();
                else if(!closing&&!single.has(name)&&!attrs.endsWith('/')&&
                    (name===stack.at(-1)||reserved.has(name)||invisible.test(attrs)))stack.push(name);
                if(!stack.length)out.push('\n');
                continue;
            }
            if(!closing&&(reserved.has(name)||invisible.test(attrs))){
                if(!single.has(name)&&!attrs.endsWith('/'))stack.push(name);
                out.push('\n');
            }else if(!closing&&/^h[1-4]$/.test(name))out.push('\n## ');
            else if(block)out.push('\n');
        }
        if(!stack.length)out.push(s.slice(cursor));
        s=out.join('');
    }
    // A streaming partial tag must never become a pseudo-title.
    return s.replace(/<(?:details|style|script|think|reasoning|statusbar|updatevariable)\b[^>]*$/gi,'').replace(/\{\{[^}]{0,2000}\}\}|!\[[^\]]*\]\([^)]*\)|\x60[^\x60\n]*\x60/g,'');
}
