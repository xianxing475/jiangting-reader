// Extra looks are local reading styles, never entries in the host's UI theme list.
// Each panorama is encoded once. Left/right crops share the decoded image.
const entries=[
    // id, short title, caption, group, effect, night, page/panel/field/ink/muted/edge/accent/foil/seal/note/quotation
    ['cosmos','星穹','环行星航线','幻想','stars',1,'101c34 162540 1e304f dceaff a9bedc 344a69 9fcaff f5ce8f 37598d 203555 b5dcff'],
    ['neon','霓城','雨夜末班车','幻想','rain',1,'13142a 1b1936 262143 e6e8ff bdbade 4d4268 65f6f4 ff8bda 803676 262144 ff9ee0'],
    ['chapel','圣堂','彩窗下的誓言','幻想','fireflies',0,'f6edd6 fdf5e3 fffbf1 30281f 635845 ccb98a 225582 93601e 7c273b ebe0c5 842b49'],
    ['moon','绯月','古堡来信','幻想','roses',1,'21161f 2c1c26 39212c f3e4df d1afb0 67404b ffa3b4 e4bc88 91314a 3b222e f7c88f'],
    ['bloom','花信','落樱寄春','日常','petals',0,'fff4ee fff8f3 fffdf9 482d34 815661 e7bfba a33f5a 9e4c47 a23554 fce5e1 953556'],
    ['summer','夏日','风过教室','日常','leaves',0,'edf9fc f5fcff ffffff 173745 3e6375 a6cddd 006688 926016 126078 d9eff5 056781'],
    ['tide','潮汐','深蓝回声','自然','bubbles',1,'09242d 0e3039 143e49 def7f3 a2ced4 35626b 73e6d5 ffb998 116563 173d47 9bf0ee'],
    ['retro','旧梦','江畔电车','故事','mist',0,'f1e7cf f9f1de fef7e8 332c20 635946 bfac86 1f564d 90602d 8b3d2b e5d8b9 843e2d'],
    ['file','案卷','未结的线索','故事','dust',0,'eeeae0 f7f3eb fffcf4 282923 5b594e b8b5a9 95392c 6b5330 95392c e1ddd1 85302a'],
    ['dust','荒原','余晖前哨','故事','dust',1,'30251f 392d25 44382d f7ebd5 d9bfa5 746051 ffbd77 f4d595 944a2b 493125 ffcb8d'],
    ['aurora','极光','北境长夜','自然','snow',1,'102527 143033 203f42 e1f9f5 b1d1cd 36595d 94f4c2 c5b5ff 1f6153 203e3e c8c0ff'],
    ['white','纯白','白昼留白','日常','',0,'fbfbfa ffffff f5f6f6 222a2c 536266 cfd5d5 225e65 53676a 304f54 ecf0ef 215d63']
];
export const extraLooks=entries.map(([id,title,verse,category,motion,night,swatches])=>{
    const [page,panel,field,ink,sub,line,accent,bronze,seal,note,quote]=swatches.split(' ').map(c=>'#'+c);
    const vars={'--jt-page':page,'--jt-panel':panel,'--jt-field':field,'--jt-ink':ink,'--jt-sub':sub,'--jt-line':line,
        '--jt-accent':accent,'--jt-bronze':bronze,'--jt-seal':seal,'--jt-note':note,'--jt-hover':note,'--jt-rail':panel,
        '--jt-shadow':night?'rgba(0,0,12,.34)':'rgba(51,36,30,.14)','--jt-shade':night?'rgba(255,255,255,.08)':'rgba(0,0,0,.06)',
        '--jt-red':night?'#ff9c9f':'#9c3441','--jt-jade':night?'#99e8bd':'#256554',
        '--SmartThemeBodyColor':ink,'--SmartThemeEmColor':sub,'--SmartThemeQuoteColor':quote,
        '--SmartThemeUnderlineColor':accent,'--SmartThemeBlurTintColor':panel,'--SmartThemeChatTintColor':page,
        '--SmartThemeBorderColor':line,'--SmartThemeBotMesBlurTintColor':page,'--SmartThemeUserMesBlurTintColor':note};
    return {id,title,name:title,verse,category,motion,dark:!!night,desk:page,vars,extra:true};
});
export function illustration(look,variant='mini',downloads){
    if(look.extra&&variant!=='mini')return downloads?.url(look.id)||'';
    const suffix=variant==='mini'?'-mini':variant;
    return new URL('art/'+look.id+suffix+'.webp',import.meta.url).href;
}
export const faces=[
    ['song','宋体','var(--jt-serif)'],['sans','黑体','var(--jt-sans)'],
    ['kai','楷体','"STKaiti","KaiTi","Kaiti SC","BiauKai",var(--jt-serif)'],
    ['local','本地字体','"JiangtingStudyLocal",var(--jt-serif)'],
    ['xiaowei','站酷小薇','"Xingxie-xiaowei",var(--jt-serif)','人文宋体'],
    ['mashan','马善政楷书','"Xingxie-mashan",var(--jt-serif)','书法楷体'],
    ['butter','站酷庆科黄油','"Xingxie-butter",var(--jt-sans)','窄体黑字'],
    ['kuaile','站酷快乐','"Xingxie-kuaile",var(--jt-sans)','圆润手绘'],
    ['longcang','龙藏体','"Xingxie-longcang",var(--jt-serif)','手写行书'],
    ['fang','仿宋','"FangSong","STFangsong","FangSong_GB2312",var(--jt-serif)','设备字体'],
    ['round','圆体','"Yuanti SC","YouYuan","Hiragino Maru Gothic ProN",ui-rounded,var(--jt-sans)','设备字体'],
    ['mono','等宽','ui-monospace,"Cascadia Mono",Consolas,"Noto Sans Mono CJK SC",monospace','设备字体'],
    ['system','系统字体','system-ui,sans-serif','设备字体']
].map(([id,name,family,kind])=>({id,name,family,kind,packed:family.startsWith('"Xingxie-')}));
export const isFileFont=id=>typeof id==='string'&&/^file\.[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/.test(id);
export const fontFamilyName=id=>'JiangtingFile-'+id.replaceAll('.','-');
export const fontVariable=id=>'--jt37-'+id.replaceAll('.','-');
export const faceById=id=>isFileFont(id)?
    {id,name:'本机字体',kind:'本机',family:'var('+fontVariable(id)+',var(--jt-serif))'}:
    faces.find(f=>f.id===id)||faces[0];
export const family=(id,loaded)=>faceById(id==='local'&&!loaded?'song':id).family;
export const faceNames=Object.fromEntries(faces.map(f=>[f.id,f.name]));
export const fontRoles=[['headingFont','章节标题'],['quoteFont','对白'],['asideFont','旁白']];
