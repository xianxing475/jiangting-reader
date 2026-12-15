import {look,clamp} from './state.js';

// Each compact recipe is designed for a phone column. Tablet margins grow
// independently. No preset owns drafts, hand preference, commands or toolbar order.
export const catalog=[
    {id:'classic',name:'经典网文',caption:'宋体 · 两字缩进',theme:'day',icon:'reading',
        phone:[18,1.90,.80,19],desk:[21,1.95,.85,920],
        options:{mode:'novel',player:'fold',avatar:false,grain:75,letter:.025,pace:'steady'}},
    {id:'story',name:'沉浸剧情',caption:'对白与旁白分色',theme:'bamboo',icon:'brand',
        phone:[18,1.85,.70,18],desk:[20.5,1.90,.8,900],
        options:{actors:true,grain:60,letter:.025,pace:'steady'}},
    {id:'chat',name:'日常对话',caption:'短句 · 左右分列',theme:'lotus',icon:'reply',
        phone:[16.5,1.60,.45,13],desk:[18,1.65,.45,840],
        options:{mode:'talk',font:'sans',indent:false,align:'left',title:'start',actors:true,
            quote:false,aside:false,grain:15,letter:.01,weight:400,hints:false,finish:false,pace:'brisk'}},
    {id:'write',name:'深度扮演',caption:'常驻书写与回看',theme:'maple',icon:'write',
        phone:[17.5,1.80,.6,16],desk:[20,1.85,.7,960],
        options:{actors:true,shortcuts:'always',indent:false,quietMeta:false,grain:45,pace:'steady'}},
    {id:'dusk',name:'深夜追更',caption:'暖棕 · 慢速滚读',theme:'lamp',icon:'night',
        phone:[18.5,1.95,.8,19],desk:[21,2,.85,880],
        options:{mode:'novel',title:'simple',player:'fold',avatar:false,grain:20,letter:.03,pace:'slow'}},
    {id:'clean',name:'极简舒读',caption:'大字 · 素纸留白',theme:'snow',icon:'leaf',
        phone:[21,1.90,.75,17],desk:[24,1.95,.85,960],
        options:{mode:'novel',font:'sans',weight:400,indent:false,align:'left',grain:0,letter:.02,art:'plain',
            quote:false,aside:false,avatar:false,title:'simple',shortcuts:'off',hints:false,pace:'slow'}}
];
export const spaces=[
    ['tight','紧凑',1.60,.45],['medium','标准',1.85,.70],['airy','舒展',2.10,1]
];
export const rates=[
    ['slow','慢读',.4],['steady','舒适',.63],['brisk','畅读',.9],['quick','快速',1.3]
];
export const labels={song:'宋体',sans:'黑体',kai:'楷体',local:'本地字体',scene:'剧情',novel:'小说',talk:'对话'};
export function velocity(p,base={}){
    const gear=rates.find(r=>r[0]===p.pace);
    if(!gear)return p.speed;
    return clamp(Math.round((p.size??base.size??18)*(p.line??base.line??1.9)*gear[2]),6,84);
}
export function recipe(item,small){
    const [size,line,gap,extent]=small?item.phone:item.desk;
    return {plan:item.id,tint:item.theme,auto:'off',paper:'match',art:'match',motion:false,
        [look(item.theme).dark?'dark':'light']:item.theme,
        size,line,gap,[small?'margin':'width']:extent,
        mode:'scene',font:'song',weight:500,title:'classic',letter:.02,indent:true,quote:true,aside:true,
        align:'justify',avatar:true,actors:false,quietMeta:true,player:'show',
        shortcuts:'typing',hints:true,finish:true,...item.options};
}
export function kept(next,old,pins,base){
    const out={...next};
    if(pins.color)for(const k of ['tint','paper','art','auto','dark','light','morning','evening','grain','motion'])delete out[k];
    if(pins.font)delete out.font;
    if(pins.size)out.size=old.size??base.size;
    return out;
}
export function nearestSpace(p,b){
    const distance=r=>Math.abs(r[2]-(p.line??b.line))+.52*Math.abs(r[3]-(p.gap??b.gap));
    return spaces.reduce((a,r)=>distance(a)<=distance(r)?a:r)[0];
}
