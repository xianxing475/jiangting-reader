// Only literal colours cross this boundary. Neither the original object nor
// CSS, URLs, fonts, scripts or selectors from a file are retained.
const fields={
    main_text_color:'BodyColor',italics_text_color:'EmColor',quote_text_color:'QuoteColor',
    underline_text_color:'UnderlineColor',blur_tint_color:'BlurTintColor',chat_tint_color:'ChatTintColor',
    user_mes_blur_tint_color:'UserMesBlurTintColor',bot_mes_blur_tint_color:'BotMesBlurTintColor',border_color:'BorderColor'
};
const mix=(a,b,t)=>a.slice(0,3).map((v,i)=>Math.round(v+(b[i]-v)*t));
const over=(c,b)=>c?mix(b,c,c[3]/255):b;
const hex=rgb=>'#'+rgb.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
const black=[0,0,0],white=[255,255,255];
let brush;
function parse(value){
    if(typeof value!=='string'||value.length>115)return;
    const raw=value.trim();
    if(!/^(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb)\([\d\s+.,%/-]+(?:deg[\d\s+.,%/-]+)?\)|[a-z]{3,24})$/i.test(raw)||
        /^(?:currentcolor|inherit|initial|unset|revert)$/i.test(raw)||!CSS.supports('color',raw))return;
    // Let the local canvas normalise percentages, alpha and short hex. Check
    // both sentinels because invalid fillStyle assignments fail silently.
    if(!brush){
        const c=document.createElement('canvas');c.width=c.height=1;
        brush=c.getContext('2d',{willReadFrequently:true});
    }
    if(!brush)return;
    brush.fillStyle='#000';brush.fillStyle=raw;
    const a=brush.fillStyle;
    brush.fillStyle='#fff';brush.fillStyle=raw;
    if(a!==brush.fillStyle)return;
    brush.clearRect(0,0,1,1);brush.fillRect(0,0,1,1);
    return [...brush.getImageData(0,0,1,1).data];
}
export function colours(data){
    if(!data||typeof data!=='object'||Array.isArray(data))return;
    const cleaned={};
    for(const key of Object.keys(fields)){
        const rgb=parse(data[key]);
        if(rgb)cleaned[key]=hex(rgb)+rgb[3].toString(16).padStart(2,'0');
    }
    if(!cleaned.main_text_color||!(cleaned.chat_tint_color||cleaned.blur_tint_color||cleaned.bot_mes_blur_tint_color))return;
    return cleaned;
}
function light(c){
    return c.slice(0,3).reduce((total,n,i)=>{
        const v=n/255;
        return total+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
}
export function contrast(a,b){
    const x=light(a)+.05,y=light(b)+.05;
    return Math.max(x,y)/Math.min(x,y);
}
export function fit(rgb,backgrounds,goal=4.6){
    const score=color=>Math.min(...backgrounds.map(bg=>contrast(color,bg)));
    const target=score(white)>score(black)?white:black;
    if(score(rgb)>=goal)return rgb;
    for(let i=1;i<=32;i++){
        const v=mix(rgb,target,i/32);
        if(score(v)>=goal)return v;
    }
    return target;
}
export function palette(data){
    if(!data)return;
    const c={};
    for(const [key,name] of Object.entries(fields))c[name]=parse(data[key]);
    if(!c.BodyColor)return;
    // A transparent chat belongs to the host background. Estimate its paper
    // from the panel tint and ink before making a readable opaque surface.
    const fallback=light(c.BodyColor)>.23?[29,31,36]:[249,248,244];
    const backdrop=over(c.BlurTintColor,fallback);
    const page=over(c.ChatTintColor||c.BotMesBlurTintColor,backdrop);
    const dark=light(page)<.18;
    const ink=fit(over(c.BodyColor,page),[page],6);
    const sameSide=bg=>(light(bg)<.18)===dark&&contrast(ink,bg)>=4.6;
    const panel=sameSide(backdrop)&&contrast(backdrop,page)<1.45?backdrop:page;
    const field=mix(panel,dark?black:white,.14);
    const surfaces=[page,panel,field];
    const accent=fit(over(c.QuoteColor||c.UnderlineColor||c.EmColor,page),surfaces);
    const sub=fit(mix(page,ink,.72),surfaces,5.4);
    const line=c.BorderColor?over(c.BorderColor,panel):mix(panel,ink,.22);
    const seal=fit(accent,[[255,246,228]]);
    const v={
        page,panel,field,ink,sub,line:contrast(line,panel)>1.23?line:mix(panel,ink,.26),
        accent,bronze:accent,seal,note:mix(page,accent,.085),hover:mix(panel,accent,.09),rail:panel,
        red:fit([177,67,51],surfaces),jade:fit([46,123,105],surfaces)
    };
    const vars={};
    for(const [key,value] of Object.entries(v))vars['--jt-'+key]=hex(value);
    vars['--jt-shadow']=dark?'rgba(0,0,0,.38)':'rgba(40,33,26,.16)';
    vars['--jt-shade']=dark?'rgba(255,255,255,.07)':'rgba(0,0,0,.06)';
    vars['--jt2-light']=dark?'#f1d8ad':'#fffcf1';
    for(const [key,value] of Object.entries({
        BodyColor:ink,EmColor:fit(over(c.EmColor||c.BodyColor,page),[page]),QuoteColor:accent,
        UnderlineColor:fit(over(c.UnderlineColor||c.QuoteColor||c.BodyColor,page),[page]),
        BlurTintColor:panel,ChatTintColor:page,BorderColor:v.line,BotMesBlurTintColor:page,UserMesBlurTintColor:v.note
    }))vars['--SmartTheme'+key]=hex(value);
    return {vars,dark,ratio:contrast(ink,page).toFixed(1)};
}
let lastKey='',lastPalette;
export function hostColours(){
    const root=getComputedStyle(document.documentElement),source={};
    for(const [key,name] of Object.entries(fields))source[key]=root.getPropertyValue('--SmartTheme'+name);
    const signature=Object.values(source).join('|');
    if(signature===lastKey)return lastPalette;
    lastKey=signature;
    return lastPalette=palette(colours(source));
}
