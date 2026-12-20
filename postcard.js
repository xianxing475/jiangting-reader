import {node} from './ui.js';
import {action,field} from './dialogs.js';
import {readingPercent} from './state.js';

const themes=[
    ['远山','#f1e8d7','#293e3c','#ad4732','#6e8170'],
    ['星图','#0b1935','#f3eddd','#f2be74','#9abbd9'],
    ['旧票','#ecd4b9','#4f322b','#a63828','#885746'],
    ['花笺','#f8eee9','#542d42','#a03957','#7e6872']
];
const pad=n=>String(n).padStart(2,'0');
const song='"Songti SC","Noto Serif SC","SimSun",serif';
const hei='"Microsoft YaHei","PingFang SC",sans-serif';
const mono='"Cascadia Mono",monospace';
const chars=text=>globalThis.Intl?.Segmenter?
    Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text),p=>p.segment):Array.from(text);

// All geometry and lettering are drawn locally. No SVG injection, remote
// font or avatar fetch, HTML screenshot, clipboard access or share service.
function draw(canvas,theme,title,verse,metrics,date){
    const c=canvas.getContext('2d');if(!c)return false;
    const [,paper,ink,red,muted]=themes[theme];
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const border=(x,y,w,h,color,width=2)=>{
        c.strokeStyle=color;c.lineWidth=width;c.strokeRect(x,y,w,h);
    };
    const dot=(x,y,r,color)=>{
        c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
    };
    const line=(points,color,width=2)=>{
        c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    const text=(s,x,y,font,color=ink,align='left',max=820)=>{
        c.textBaseline='alphabetic';c.textAlign=align;c.fillStyle=color;c.font=font;c.fillText(s,x,y,max);
    };
    const arc=(x,y,r,start,end,color,width)=>{
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,start,end);c.stroke();
    };
    let seed=31;
    const rng=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296);
    const label=pad(date.getMonth()+1)+' / '+pad(date.getDate());
    const year=String(date.getFullYear());
    const grad=c.createLinearGradient(0,0,0,1440);
    grad.addColorStop(0,theme===1?'#1f3257':paper);grad.addColorStop(.62,paper);
    grad.addColorStop(1,['#d7d7bf','#091225','#dfbf9d','#f4dfdc'][theme]);
    rect(0,0,1080,1440,grad);
    for(let i=0;i<15400;i++)rect(Math.floor(rng()*1080),Math.floor(rng()*1440),1+rng(),1+rng(),ink+'10');
    if(theme===0){
        dot(802,211,85,'#bd5438');
        for(let n=0;n<5;n++){
            let level=220+n*47;
            c.beginPath();c.moveTo(0,485);
            for(let x=-4;x<1090;x+=5){
                level=level*.9+.1*(206+n*47+61*Math.sin(x*.008-1.5*n)+36*Math.cos(x*.016+1.5*n))+(rng()-.5)*18;
                c.lineTo(x,level);
            }
            c.lineTo(1080,480);c.lineTo(0,480);c.closePath();
            const fog=c.createLinearGradient(0,120+n*49,0,490);
            fog.addColorStop(0,['#9fafa2','#91a198','#657d73','#3d5c55','#284c43'][n]);
            fog.addColorStop(1,'#f1e8d700');c.fillStyle=fog;c.fill();
        }
        for(let i=0;i<5;i++){
            const x=520+i*32,y=112+16*Math.sin(i*1.2);
            line([[x,y],[x+9,y+6],[x+20,y-2]],ink,2.2);
        }
        line([[114,486],[762,486]],muted+'77');
        rect(852,452,86,86,red);text('读',895,516,'600 53px '+song,paper,'center');
        text(year+'  /  '+label,118,111,'26px '+mono);
    }else if(theme===1){
        for(let i=0;i<232;i++){
            const x=rng()*1080,y=rng()*530;
            dot(x,y,1+rng()*2,i%5?ink+'89':red+'bb');
        }
        for(let i=0;i<4;i++)arc(763,185,111+69*i,0,Math.PI*2,muted+'49',1.4);
        dot(763,185,69,red);dot(787,165,65,'#1b2e50');
        line([[50,340],[245,254],[392,292],[536,125],[646,231],[917,394],[1054,328]],muted,2);
        for(const [x,y] of [[245,254],[392,292],[536,125],[646,231],[917,394]]){
            dot(x,y,8,red);arc(x,y,17,0,Math.PI*2,red+'61',2);
        }
        text('N° '+year+'.'+label.replace(' / ','.'),108,114,'27px '+mono,red);
        text('✦',540,457,'46px '+song,red,'center');
        line([[115,444],[456,444]],muted+'88');line([[624,444],[965,444]],muted+'88');
    }else if(theme===2){
        border(54,52,972,1336,red,4);border(69,67,942,1306,red,1.4);
        rect(92,89,896,188,red);
        text('单 程 书 票',132,211,'bold 78px '+hei,paper);
        text(pad(date.getHours())+' : '+pad(date.getMinutes()),946,207,'bold 53px '+mono,paper,'right',258);
        text(year+'  ·  '+label,117,355,'bold 34px '+mono);
        for(let x=640;x<962;x+=6+rng()*9)rect(x,312,2+rng()*5,53,ink);
        c.setLineDash([12,12]);line([[67,422],[1013,422]],red,3);c.setLineDash([]);
        for(const x of [66,1014])dot(x,422,19,red);
        for(let y=653;y<1060;y+=78)line([[116,y],[960,y]],muted+'33');
    }else{
        const flower=(x,y,size,angle)=>{
            c.save();c.translate(x,y);c.rotate(angle);
            for(let j=0;j<7;j++){
                c.rotate(Math.PI*2/7);c.beginPath();
                c.ellipse(0,-size*.72,size*.39,size*.78,0,0,Math.PI*2);
                c.fillStyle=j%2?'#cf728bc5':'#df96a7bc';c.fill();
            }
            dot(0,0,size*.28,'#b48148');c.restore();
        };
        line([[1100,20],[897,154],[680,217],[546,365]],'#6d7d59',6);
        for(let i=0;i<12;i++){
            const x=583+i*45,y=345-i*25;
            c.beginPath();c.ellipse(x,y+(i%2?47:-42),65,22,i%2?.48:-1.32,0,2*Math.PI);
            c.fillStyle=i%3?'#8a9c75bd':'#616f5dbd';c.fill();
        }
        flower(853,186,89,.2);flower(975,46,61,-.2);flower(629,302,51,.1);flower(976,324,36,.34);
        line([[117,136],[117,397]],red,2);
        text(year,150,175,'italic 46px '+song,muted);
        text(label,150,305,'italic 70px '+song,red);
        line([[117,439],[963,439]],red+'99',1.5);
    }
    const center=theme===1,face=theme===2?hei:song;
    let lines=[],size=verse.trim().length<35?54:45;
    const content=chars(verse.trim().replace(/\n{3,}/g,'\n\n'));
    const space=theme===0?456:504;
    for(;size>=30;size--){
        c.font='500 '+size+'px '+face;
        lines=[''];
        for(const ch of content){
            if(ch==='\n'){lines.push('');continue}
            if(c.measureText(lines.at(-1)+ch).width>806&&lines.at(-1)&&!/[，。、？！：；…！？）」』”]/.test(ch))lines.push('');
            lines[lines.length-1]+=ch;
        }
        if(lines.length*size*1.6<=space)break;
    }
    if(size<30)return false;
    const shift=Math.round(Math.max(0,space-lines.length*size*1.6)*.43);
    text(title||'读到这里',center?540:118,(theme===0?612:553)+shift,'bold 64px '+face,ink,center?'center':'left',theme===0?712:842);
    const y=(theme===0?718:667)+shift;
    for(let i=0;i<lines.length;i++)text(lines[i],center?540:119,y+i*size*1.6,'500 '+size+'px '+face,ink,center?'center':'left',852);
    line([[118,1181],[961,1181]],muted+'80',2);
    if(metrics){
        text(metrics,121,1256,'500 34px '+hei,ink);
        text('星 邪 书 房',958,1329,'600 27px '+song,red,'right');
    }else text('星 邪 书 房',540,1280,'600 31px '+song,muted,'center');
    return true;
}

export function createPostcard({pop,journal}){
    return function postcard({quote='',back}={}){
        const state=journal.state(),date=new Date();
        pop.open('postcard','阅读纪念卡',(main,end,dispose)=>{
            const art=node('canvas');art.width=1080;art.height=1440;
            art.setAttribute('role','img');art.setAttribute('aria-label','纪念卡导出预览');
            const frame=node('div','jt34-postcard'),editor=node('div','jt34-caption');
            const tags=node('div','jt34-tags'),title=field('标题','读到这里',18);
            const body=field('写一句想留住的话',quote?chars(quote.slice(0,400)).slice(0,100).reduce((s,ch)=>s.length+ch.length<=160?s+ch:s,''):'这一页，留给今天。',160,'textarea');
            const label=node('label','jt34-check'),stats=node('input');stats.type='checkbox';stats.checked=false;
            label.append(stats,'加上本篇进度、时长和书签数');label.hidden=!state.available;
            const hint=node('small','jt2-muted');hint.setAttribute('role','status');
            const save=action('保存图片',saveFile,'jt2-filled','save');
            let pick=0,dead=false,raf=0,valid=false;
            function render(){
                if(dead)return;
                raf=0;
                const metrics=stats.checked&&state.available?
                    '读至 '+readingPercent(state.position.ratio)+'%　·　'+Math.floor(state.book.seconds/60)+' 分钟　·　'+state.book.marks.length+' 枚书签':'';
                valid=draw(art,pick,title.value.trim(),body.value,metrics,date);
                save.disabled=!valid;
                hint.textContent=!valid?'文字或换行过多，请精简。':quote?'只导出预览内容，请检查摘录。':'本机生成 · 1080 × 1440';
                for(const b of tags.children)b.setAttribute('aria-pressed',String(Number(b.dataset.card)===pick));
            }
            function schedule(){if(!raf)raf=requestAnimationFrame(render)}
            function saveFile(){
                if(raf){cancelAnimationFrame(raf);render()}
                if(!valid||dead)return;
                save.disabled=true;
                art.toBlob(file=>{
                    if(dead)return;
                    save.disabled=!valid;
                    if(!file){hint.textContent='生成图片失败，请重试。';return}
                    const link=node('a'),url=URL.createObjectURL(file);
                    link.href=url;link.download='星邪书房-'+date.getFullYear()+pad(date.getMonth()+1)+pad(date.getDate())+'-'+themes[pick][0]+'.png';
                    document.body.append(link);link.click();link.remove();
                    setTimeout(()=>URL.revokeObjectURL(url),30000);
                    hint.textContent='已请求保存，请查看客户端下载。';
                },'image/png');
            }
            themes.forEach(([name],i)=>{
                const b=action(name,()=>{pick=i;schedule()},'jt2-chipbtn');b.dataset.card=String(i);tags.append(b);
            });
            editor.append(tags,title,body,label);
            if(quote)editor.append(node('small','jt34-tip',body.value.length<quote.length?'已截取摘录开头。可在上方改写或删去敏感信息。':'可修改卡片文字，原摘录保持不变。'));
            for(const el of [title,body,stats])el.addEventListener('input',schedule);
            frame.append(art,editor);main.append(frame);
            if(back)end.append(action('返回',back));
            end.append(hint,save);
            dispose(()=>{dead=true;cancelAnimationFrame(raf);art.width=art.height=0});
            render();return tags.firstChild;
        });
    };
}
