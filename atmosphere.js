import {plate,stylePlate} from './stage-data.js';

// Two narrow margins are painted at a capped pixel density. The bitmap is
// decorative, does not take pointer input and never participates in chat layout.
const editions={
    bloom:['#d47291','petal'],neon:['#31cce8','neon'],moon:['#ce5572','ruby'],file:['#92734a','dust'],
    cosmos:['#e9c476','orbit'],chapel:['#d5a951','glass'],summer:['#62ac64','leaf'],tide:['#53c9de','bubble'],
    retro:['#b87d42','dust'],dust:['#e3a674','sand'],aurora:['#81ebbc','prism'],white:['#ad5450','paper']
};
const themes={
    rain:['#72a4bb','rain'],storm:['#7895b6','storm'],snow:['#dbf4ff','snow'],mist:['#a5bbbc','mist'],
    candle:['#ffac46','spark'],bloom:['#f09ab1','petal'],firefly:['#d7db65','fly'],battle:['#e47937','ember'],
    dread:['#724651','ink'],stars:['#a0aee9','star'],aurora:['#6bdfb5','aurora']
};
const tint={day:'#edc56e',night:'#4b6592',dusk:'#df7546',dawn:'#d39083',auto:'transparent'};
const moods={plain:'transparent',sad:'#7197b5',tender:'#e79dac',tense:'#cb5e39',wonder:'#6fc5a7'};
const tau=Math.PI*2;
function rand(i){const f=Math.sin((i+1)*157.37)*37218.281;return f-Math.floor(f)}
function point(ctx,x,y,r,alpha,color,type,t,i){
    ctx.save();ctx.translate(x,y);ctx.fillStyle=ctx.strokeStyle=color;ctx.globalAlpha=alpha;
    ctx.beginPath();
    switch(type){
        case 'rain':case 'storm':
            ctx.lineWidth=Math.max(.65,r*.28);ctx.moveTo(-2*r,6*r);ctx.lineTo(0,0);ctx.stroke();break;
        case 'fly':case 'spark':case 'ember':
            ctx.shadowBlur=type==='ember'?4:8;ctx.shadowColor=color;
            ctx.ellipse(0,0,r*.66,type==='ember'?r*1.75:r*.7,-.23,0,tau);ctx.fill();break;
        case 'star':case 'orbit':case 'prism':
            ctx.rotate(i+t*.14);
            for(let k=0;k<8;k++){const a=k*tau/8,d=k%2?.52*r:r*2;ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d)}
            ctx.closePath();ctx.fill();break;
        case 'leaf':case 'petal':
            ctx.rotate(t*.62+i);
            ctx.scale(1,.45+.55*Math.abs(Math.cos(i+t*.74)));
            ctx.moveTo(-r*2,0);ctx.bezierCurveTo(-r,-2*r,r,-1.6*r,2*r,0);ctx.bezierCurveTo(r,1.2*r,-r,2*r,-2*r,0);ctx.fill();break;
        case 'neon':
            ctx.lineWidth=1.3;ctx.moveTo(0,0);ctx.lineTo(0,r*5);ctx.stroke();break;
        case 'bubble':
            ctx.lineWidth=.75;ctx.arc(0,0,r*1.8,0,tau);ctx.stroke();break;
        case 'glass':case 'ruby':case 'paper':
            ctx.rotate(i+t*.17);ctx.fillRect(-r,-r,2*r,2*r);break;
        case 'ink':case 'mist':case 'aurora':{
            const g=ctx.createRadialGradient(0,0,0,0,0,r*13);g.addColorStop(0,color);g.addColorStop(1,'transparent');
            ctx.fillStyle=g;ctx.arc(0,0,r*13,0,tau);ctx.fill();break;
        }
        default:ctx.arc(0,0,r,0,tau);ctx.fill();
    }
    ctx.restore();
}
export function createAtmosphere(){
    const wrap=document.createElement('div'),canvas=document.createElement('canvas');
    wrap.id='jt38-air';wrap.inert=true;wrap.setAttribute('aria-hidden','true');wrap.append(canvas);
    const c=canvas.getContext('2d',{alpha:true});
    let job=0,last=0,stamp='',configuration=null,start=0,running=false;
    function stop(){
        running=false;cancelAnimationFrame(job);job=0;
    }
    function pause(){
        if(running)stop();
    }
    function clear(){
        stop();wrap.remove();configuration=null;stamp='';
        if(canvas.width>1)canvas.width=canvas.height=1;
    }
    function frame(now){
        if(!configuration||!c||document.hidden){stop();return}
        const {w,h,shape,base,light,tone,shade,fx,level,scale}=configuration;
        if(running)job=requestAnimationFrame(frame);
        if(running&&now-last<1000/configuration.fps)return;
        last=now;
        c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
        const t=(now-start)/1000;
        const count=light?9:Math.min(60,Math.floor(h/24)+10);
        const width=Math.min(w*.125,91);
        for(let i=0;i<count;i++){
            const accent=i%5===0,kind=accent?base:shape;
            const p=rand(i),b=rand(i+95),z=rand(i+43);
            const fall=kind==='rain'||kind==='storm';
            const up=['fly','bubble','spark','ember','glass'].includes(kind);
            const speed=fall?148+132*p:kind==='snow'?12+p*20:kind==='petal'||kind==='leaf'?17+p*13:kind==='ember'?45+p*45:5+p*10;
            const cycle=h+44;
            const y=((b*cycle+t*(up?-1:1)*speed)%cycle+cycle)%cycle-22;
            const offset=1+width*z+(fall?0:6*Math.sin(i+t*.81));
            const x=i%2?offset:w-offset;
            const r=(kind==='petal'||kind==='leaf'?2.1:.75)+1.46*p;
            const alpha=(.58+.18*Math.sin(p*t*2+i))*Math.max(.15,1-z*.75);
            point(c,x,y,r,alpha,accent?shade:tone,kind,t,i);
        }
        if(fx==='aurora'){
            for(let j=0;j<4;j++){
                c.save();c.translate(j%2?w:0,0);c.scale(j%2?-1:1,1);c.beginPath();
                const offset=Math.sin(t*.26+j)*width*.17;
                c.moveTo(0,0);c.bezierCurveTo(width*(1.6-j*.2)+offset,h*.32,-width*.25,h*.42,width*.72+offset,h);
                c.strokeStyle=j%2?'#7df6c1':'#8679e2';c.lineWidth=width*.19;
                c.globalAlpha=.23;c.shadowBlur=14;c.shadowColor=c.strokeStyle;c.stroke();c.restore();
            }
        }
        if(fx==='stars'){
            const progress=t%8/8,x=w-width*.8+width*progress,y=h*(.12+progress*.75);
            c.save();c.globalAlpha=.7*Math.sin(progress*Math.PI);c.beginPath();
            c.moveTo(x,y);c.lineTo(x+9,y-38);c.lineWidth=.9;c.strokeStyle='#fff6db';c.stroke();c.restore();
        }
        if(fx==='battle'||fx==='storm'){
            c.save();c.strokeStyle=fx==='storm'?'#c4ebff':'#b14321';
            c.globalAlpha=fx==='storm' ? .21+.19*(.5+.5*Math.cos(t*.72)) : .37;
            c.lineWidth=fx==='storm'?1.35:.8;
            for(let side=0;side<2;side++){
                c.save();c.translate(side?w:0,side?h:0);if(side)c.scale(-1,-1);
                let x=width*.28,y=0;c.beginPath();c.moveTo(x,y);
                for(let n=0;n<7;n++){
                    x=width*(.1+.6*rand(n+side*7));y+=h*(.024+.018*rand(n+17));c.lineTo(x,y);
                    if(n%3===1){c.lineTo(x+width*.12,y+14);c.lineTo(x,y)}
                }
                c.stroke();c.restore();
            }
            c.restore();
        }
        if(fx==='aurora'||fx==='mist'||fx==='dread'){
            for(let i=0;i<4;i++){
                const y=h*(i*.28+.05)+Math.sin(t*.24+i)*h*.075;
                point(c,i%2?w:0,y,11,.34,tone,fx==='aurora'?'aurora':'mist',t,i);
            }
        }
        if(fx==='candle'||fx==='storm'||fx==='battle'){
            // Never flash. A slow low-amplitude change in edge light suffices.
            const fade=.16+.045*Math.sin(t*1.2)+.025*Math.sin(t*3.1);
            const y=fx==='storm'?0:h;
            for(const x of [0,w])point(c,x,y,15,fade+.3*level,tone,'mist',t,0);
        }
    }
    function paint(box,state,layout,config,reduced){
        if(!box||!config.weather||!config.intensity||document.hidden){clear();return}
        const id=stylePlate(layout.press||layout.paper,layout.night);
        const [shade,base]=editions[id];
        const [tone,shape]=themes[state.scene]||editions[id];
        const rect=[Math.round(box.left),Math.round(box.top),Math.round(box.width),Math.round(box.height)];
        const [x,y,w,h]=rect;
        const level=config.intensity/100;
        const light=layout.lite||config.light||navigator.connection?.saveData||
            (navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=4;
        const balanced=layout.narrow&&layout.performance!=='full';
        const animate=!reduced&&!layout.lite&&config.motion&&c&&
            (state.scene!=='clear'||state.tone!=='plain');
        const shadow=layout.type?.pageShade??!layout.narrow;
        const key=[...rect,id,state.scene,state.time,state.tone,light,!!animate,level,shadow,balanced].join('/');
        if(stamp===key&&wrap.isConnected){
            if(animate&&!running){running=true;job=requestAnimationFrame(frame)}
            return;
        }
        stop();stamp=key;
        const scale=light?1:Math.min(devicePixelRatio||1,balanced?1.1:1.45,Math.sqrt(1600000/(w*h)));
        const tex=state.scene==='snow'?'frost':['rain','storm'].includes(state.scene)?'rain':'';
        configuration={w,h,shape,base,light,tone,shade,fx:state.scene,level,scale,fps:light?12:balanced?18:26};
        const set=(key,v)=>wrap.style.setProperty('--air-'+key,v);
        wrap.dataset.scene=state.scene;wrap.dataset.style=id;
        set('ink',tone);set('rim',shade);set('clock',tint[state.time]||'transparent');set('mood',moods[state.tone]||'transparent');
        wrap.toggleAttribute('data-no-shade',!shadow);
        set('art',!shadow||light||!layout.press?'none':'url("'+plate(id)+'")');
        set('glass',!shadow||light||!tex?'none':'url("'+plate(tex)+'")');
        Object.assign(wrap.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',opacity:String(level*(layout.lite ? .45 : 1))});
        if(!wrap.isConnected)document.body.append(wrap);
        if(!c)return;
        const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
        if(canvas.width!==cw)canvas.width=cw;
        if(canvas.height!==ch)canvas.height=ch;
        start=performance.now();last=0;
        running=!!animate;frame(start);
    }
    return {paint,clear,pause};
}
