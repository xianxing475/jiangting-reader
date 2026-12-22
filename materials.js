const defaults={bamboo:'xuan',snow:'book',day:'book',maple:'vellum',night:'glass',lamp:'kraft',ink:'xuan',lotus:'letter',
    bloom:'letter',neon:'grid',file:'book',tide:'glass',moon:'xuan',cosmos:'grid',summer:'letter',chapel:'vellum',retro:'kraft',dust:'kraft',aurora:'glass',white:'book'};
const tiles=new Map();
// One repeatable tile per material and strength. Never draw over text, chapter lines or card controls.
export function texture(kind,id,grain,dark){
    if(kind==='match')kind=defaults[id]||'book';
    if(kind==='plain'||!grain)return 'none';
    const token=[kind,grain,!!dark].join('/');
    if(tiles.has(token))return tiles.get(token);
    const canvas=document.createElement('canvas'),n=144;
    canvas.width=canvas.height=n;
    const c=canvas.getContext('2d');
    if(!c)return 'none';
    let seed=614;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const strong=grain/100,tone=dark?'#fee4be':'#533516';
    const fine=(count,len,alpha)=>{
        c.lineWidth=.7;
        for(let i=0;i<count;i++){
            const x=rand()*n,y=rand()*n,a=rand()*Math.PI*2,d=rand()*len;
            c.strokeStyle=rand()>.64?'#fff':tone;
            c.globalAlpha=strong*alpha*(.4+rand()*.6);
            c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);c.stroke();
        }
    };
    if(kind==='kraft'||kind==='vellum'){
        c.globalAlpha=strong*(kind==='kraft'?.17:.095);c.fillStyle='#b97731';c.fillRect(0,0,n,n);
        for(let i=0;i<28;i++){
            const x=n*rand(),y=n*rand(),r=6+rand()*39;
            c.globalAlpha=strong*.065;
            for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
                const g=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);
                g.addColorStop(0,i%2?'#965121':'#fff1b4');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,0,n,n);
            }
        }
    }
    if(kind==='grid'||kind==='letter'){
        c.fillStyle=dark?'#91d8f0':'#396f9c';c.globalAlpha=strong*.21;
        for(let i=0;i<n;i+=kind==='grid'?18:36){
            c.fillRect(0,i,n,1);if(kind==='grid')c.fillRect(i,0,1,n);
        }
    }
    if(kind==='xuan'||kind==='kraft')fine(kind==='xuan'?680:1200,kind==='xuan'?18:8,.145);
    const count=kind==='glass'?12500:kind==='book'?6900:2800;
    for(let i=0;i<count;i++){
        c.globalAlpha=strong*rand()*(kind==='glass'?.21:.15);
        c.fillStyle=rand()<(dark?.65:.33)?'#fff':tone;
        c.fillRect(Math.floor(rand()*n),Math.floor(rand()*n),1,1);
    }
    const url='url("'+canvas.toDataURL()+'")';
    if(tiles.size>=12)tiles.delete(tiles.keys().next().value);
    tiles.set(token,url);return url;
}
