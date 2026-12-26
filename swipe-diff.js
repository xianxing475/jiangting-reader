// Work on sentence boundaries first. A bounded LCS keeps paragraphs aligned
// after insertions. A longer tail is retained verbatim, never discarded.
const normalize=s=>s.trim().replace(/\s+/gu,' ');
function split(text){
    const out=[];
    let end=0;
    for(const m of text.matchAll(/[。！？!?…]+[」』”’"）)]*|\r?\n+/gu)){
        const stop=m.index+m[0].length;
        if(stop>end){
            const bit=text.slice(end,stop);
            if(bit.trim()||!out.length)out.push(bit);
            else out[out.length-1]+=bit;
            end=stop;
        }
        if(out.length>=240)break;
    }
    if(end<text.length)out.push(text.slice(end));
    return out;
}
export function compareText(left,right){
    const a=split(left),b=split(right),x=a.map(normalize),y=b.map(normalize);
    const N=x.length,M=y.length;
    const d=Array.from({length:N+1},()=>new Uint16Array(M+1));
    for(let i=N-1;i>=0;i--)for(let j=M-1;j>=0;j--)
        d[i][j]=x[i]===y[j]?1+d[i+1][j+1]:Math.max(d[i+1][j],d[i][j+1]);
    let i=0,j=0;
    const groups=[];
    function put(same,l,r){
        let g=groups.at(-1);
        if(!g||g.same!==same){g={same,left:'',right:''};groups.push(g)}
        g.left+=l;g.right+=r;
    }
    while(i<N||j<M){
        if(i<N&&j<M&&x[i]===y[j])put(true,a[i++],b[j++]);
        else if(j>=M||i<N&&d[i+1][j]>=d[i][j+1])put(false,a[i++],'');
        else put(false,'',b[j++]);
    }
    return groups;
}
export function edges(a,b){
    const x=Array.from(a),y=Array.from(b);
    let left=0,right=0;
    while(left<x.length&&left<y.length&&x[left]===y[left])left++;
    while(right<x.length-left&&right<y.length-left&&x[x.length-1-right]===y[y.length-1-right])right++;
    return [x,y].map(v=>[v.slice(0,left).join(''),v.slice(left,v.length-right).join(''),v.slice(v.length-right).join('')]);
}
