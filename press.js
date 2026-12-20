// Typography remains separate from the personal settings. A style is addressed by
// the paper actually on screen, not by the backdrop or the global UI theme.
import {extraLooks, family, faceById} from './collection.js';

const fields=['font','headingFont','quoteFont','asideFont','line','gap','letter','weight','indent','align','width','margin'];
const values={
 // Body, heading, dialogue, aside, leading, space after, tracking, weight, indent, alignment, measure, mobile margin.
 bloom: ['round','mashan','kuaile','kai',1.95, .95,.04,400,true, 'left',   790,18],
 neon:  ['sans','butter','mono','system',1.75,1.05,.02,500,false,'left',   900,14],
 file:  ['fang','sans','mono','kai',     1.80, .55,.05,500,false,'justify',850,19],
 tide:  ['xiaowei','kai','song','xiaowei',2.15,1.25,.07,400,false,'left', 740,24],
 moon:  ['song','xiaowei','kai','mashan',1.85,.50,.04,500,true,'justify', 760,21],
 cosmos:['system','sans','mono','round',2.00,1.10,.05,400,false,'left',   960,20],
 summer:['round','kuaile','sans','kai', 1.85, .80,.02,400,true,'left',    820,15],
 chapel:['xiaowei','mashan','song','kai',1.95,.75,.06,500,true,'justify', 800,22],
 retro: ['fang','xiaowei','kai','song', 1.90, .65,.03,500,true,'justify', 880,17],
 dust:  ['sans','butter','system','mono',1.65,.65,.02,600,false,'left',   930,13],
 aurora:['kai','mashan','round','xiaowei',2.05,1,.04,400,true,'left',    770,20],
 white: ['system','sans','sans','system',1.85,1.30,0,400,false,'left',    840,23]
};
const editions=Object.fromEntries(extraLooks.map(({id,title,verse,vars})=>[id,{
 id,title,verse,vars,format:Object.fromEntries(fields.map((k,i)=>[k,values[id][i]]))
}]));
const choices=[['house','风格原配'],['mine','保留我的排版'],['mix','自由调整']];
export const allowed=id=>Object.hasOwn(editions,id);
const keys=new Set([...fields,'title','quote','aside','size']);
const pick=v=>Object.fromEntries(Object.entries(v||{}).filter(([k])=>keys.has(k)));
export function cleanPrints(raw,normalize){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
    const result={};
    for(const id of Object.keys(editions)){
        const item=raw[id];
        if(!item||!choices.some(([v])=>v===item.mode))continue;
        // Only flat type keys can reach normalize, even with an imported profile.
        result[id]={mode:item.mode,adjust:pick(normalize(pick(item.adjust),false))};
    }
    return result;
}
export function selectPrint(p,id,mode,adjust){
    if(!allowed(id)||!choices.some(([v])=>v===mode))return {};
    const saved=p.printLayouts?.[id]?.adjust||{};
    return {printLayouts:{...p.printLayouts,[id]:{mode,adjust:adjust===null?{}:{...saved,...pick(adjust)}}}};
}
export function adjustPrint(p,id,partial){
    const changes=pick(partial);
    if(!allowed(id)||!p.printLayouts?.[id]||p.printLayouts[id].mode==='mine'||!Object.keys(changes).length)return partial;
    const rest=Object.fromEntries(Object.entries(partial).filter(([k])=>!keys.has(k)));
    return {...rest,...selectPrint(p,id,'mix',changes)};
}
export function printView(p,id,small,mode=p.printLayouts?.[id]?.mode||'mine'){
    if(!allowed(id)||mode==='mine')return p;
    // Keep the reader's accessible size and on/off choices. The desktop width
    // and mobile gutters are independent, as are per-character preferences.
    const {width,margin,...format}=editions[id].format;
    return {...p,...format,title:'classic',...(small?{margin}:{width}),...(mode==='mix'?p.printLayouts?.[id]?.adjust:{})};
}
const element=(name,cls,label)=>{
    const el=document.createElement(name);el.className=cls||'';
    if(label!=null)el.textContent=label;
    return el;
};
export function selector(id,mode){
    const row=element('label','jp-switch'),box=element('select','jp-select');
    box.dataset.print=id;
    box.setAttribute('aria-label',editions[id].title+'的正文排版');
    for(const [v,label] of choices)box.add(new Option(label,v));
    box.value=mode;
    row.append(element('span','','正文排版'),box);
    return row;
}
export function setTypeSample(el,p,fontLoaded){
    const typ=family(p.font,fontLoaded);
    const get=k=>p[k]&&p[k]!=='inherit'?family(p[k],fontLoaded):typ;
    for(const [key,value] of Object.entries({body:typ,head:get('headingFont'),quote:get('quoteFont'),aside:get('asideFont'),
      spacing:p.letter+'em',leading:p.line??1.94,weight:p.weight,gap:(p.gap??.86)+'em',indent:p.indent?'2em':'0',align:p.align})){
        const prop='--jp-'+key;
        if(el.style.getPropertyValue(prop)!==String(value))el.style.setProperty(prop,value);
    }
    el.classList.toggle('jp-plain',!p.quote);
    el.classList.toggle('jp-flat',!p.aside);
}
export function specimen(id,mode,p,small,loaded,sample){
    const e=editions[id],v=printView(p,id,small,mode);
    const leaf=element('section','jp-proof');leaf.dataset.printSample=id;
    leaf.classList.toggle('jp-mine',mode==='mine');
    leaf.setAttribute('aria-label','排版试读');
    for(const [k,val] of Object.entries(e.vars))if(k.startsWith('--jt-'))leaf.style.setProperty(k,val);
    leaf.style.setProperty('--jp-dialogue',e.vars['--SmartThemeQuoteColor']);
    setTypeSample(leaf,v,loaded);
    const cap=element('div','jp-colophon');
    cap.append(element('span','','试读'),element('span','',faceById(v.font).name+'  /  '+(v.line??1.94)+' 倍行距'));
    if(sample){
        cap.firstChild.textContent='当前剧情';
        const title=element('h3','','第 '+sample.number+' 层');
        leaf.append(cap,title);
        for(const line of sample.lines){
            const row=element('p','');
            for(const [role,text] of line)row.append(role?element(role,'',text):document.createTextNode(text));
            leaf.append(row);
        }
        return leaf;
    }
    const h=element('h3','','雨夜重逢');
    const first=element('p','','雨水顺着屋檐缓缓落下。');
    const line=element('p','');line.append(element('q','','“你还记得我吗？”'));
    const last=element('p','','她在路灯下，');last.append(element('em','','轻声问道。'));
    leaf.append(cap,h,first,line,last);
    return leaf;
}

// Separate graphic compositions. The drawing has no access to the conversation.
// It changes only with the current book, its bookmark count and reading progress.
const art={
 bloom:`<path d="M12 89Q46 37 94 47T164 18M57 50Q54 27 41 20M97 48L130 77M70 52Q84 72 73 84" stroke-width="1.5"/>
   <path class="jp-solid" d="M52 42Q26 45 25 22Q44 22 52 42M112 58Q115 75 98 82Q94 67 112 58M80 45Q84 22 109 24Q101 43 80 45"/>
   <g class="jp-petals">`+[[52,44,11],[83,49,7],[118,51,9],[29,74,6],[61,66,5],[111,21,6],[145,38,10],[88,77,6]].map(([x,y,r])=>`<g class="jp-bead" transform="translate(${x} ${y})">${[0,72,144,216,288].map(n=>`<ellipse transform="rotate(${n})" cy="-${r*.64}" rx="${r*.46}" ry="${r*.66}"/>`).join('')}</g>`).join('')+'</g>',
 neon:`<path d="M0 20H57L80 43H168L196 15H339M1 79H63L91 51H193L215 73H342" opacity=".48" stroke-width="2"/>
   <path d="M0 58H79L99 38H256L279 61H340" stroke-width="5" opacity=".3"/>
   <path class="jp-path" pathLength="100" d="M0 58H79L99 38H256L279 61H340" stroke-width="3"/>
   <path d="M2 88H180L225 43M51 24H78M244 22H334" stroke-dasharray="2 4"/>`,
 file:`<path d="M26 13L158 6L164 88L32 96Z M18 20L154 17L156 94H17Z"/><path stroke-dasharray="2 4" d="M27 31H130M27 44H130M27 57H130M27 70H130"/>
   <path d="M66 0V28A7 7 0 0 1 52 28V11A4 4 0 0 1 60 11V26" stroke-width="2.5"/>
   <path d="M45 72L89 31L124 62L144 30" stroke-width="1.5"/>`,
 tide:`<g transform="translate(78 52)"><circle r="48" stroke-dasharray="1 4" stroke-width="4"/><circle r="42"/><circle r="32" stroke-dasharray="3 2"/><circle r="18"/><path d="M-43 0H43M0 -43V43"/><path class="jp-solid" d="M0 0L-17 -38A42 42 0 0 1 26 -33Z"/>
   <circle r="44" pathLength="100" class="jp-path" stroke-width="3" transform="rotate(-90)"/></g><path d="M148 8V97M148 20h22M148 42h12M148 64h22M148 86h12"/>`,
 moon:`<path d="M33 105V60Q32 25 87 3Q142 25 141 60V105M43 105V59Q43 30 87 12Q131 30 131 59V105M30 75L87 12L145 75M87 13V97"/>
    <path class="jp-solid" d="M103 22A27 27 0 1 0 124 64A23 23 0 0 1 103 22Z"/><circle cx="87" cy="50" r="31"/>`,
 cosmos:`<g transform="translate(89 50) rotate(-19)"><ellipse rx="88" ry="25"/><ellipse rx="70" ry="15" transform="rotate(38)"/><circle r="38" stroke-dasharray="1 5" stroke-width="3"/><circle r="26"/><circle r="19" class="jp-solid"/><path d="M-1 -51V51M-92 0H90" opacity=".42"/><circle r="42" pathLength="100" class="jp-path" stroke-width="2"/></g>
   <path d="M9 8h12M15 2v12M145 81h18M154 72v18M128 8h8M132 4v8"/>`,
 summer:`<g transform="translate(122 52)"><circle r="30" class="jp-solid"/><circle stroke-dasharray="2 8" r="40" stroke-width="9"/></g>
   <path d="M1 74Q23 44 55 78Q81 42 109 76H180M0 82H162"/><path d="M0 52Q81 -1 80 39T165 13" stroke-dasharray="4 3"/><path d="M148 9L179 3L161 24L160 14Z" class="jp-solid"/>`,
 chapel:`<g transform="translate(89 52)"><circle r="47" stroke-width="2"/><circle r="43"/><circle r="11"/>
   ${Array.from({length:8},(_,i)=>`<path transform="rotate(${i*45})" d="M0 -10Q-18 -24 0 -43Q18 -24 0 -10Z" class="jp-bead"/>`).join('')}
   <path d="M-8 0H8M0 -8V8"/></g><path d="M8 99V42Q8 20 34 7Q60 20 60 42M170 99V42Q170 20 144 7Q118 20 118 42"/>`,
 retro:`<g transform="translate(94 52)"><circle r="50" class="jp-solid"/><circle r="44"/><circle r="40"/><circle r="35"/><circle r="29"/><circle r="23"/><circle r="16"/><circle r="4"/><circle r="48" pathLength="100" class="jp-path" stroke-width="2"/></g>
   <path d="M170 0L155 71L129 86L124 78L144 62L158 0Z" stroke-width="2"/>`,
 dust:`<path d="M5 85L48 29L73 54L106 10L173 86ZM32 86L74 61L90 77L131 52L172 86" class="jp-solid"/>
   <path d="M6 88Q80 72 66 55T118 40T163 10" stroke-dasharray="6 3" stroke-width="2"/>
   <path d="M5 95H175" stroke-width="5" stroke-dasharray="1 5"/><path class="jp-path" pathLength="100" d="M5 95H175" stroke-width="2"/>`,
 aurora:`<path d="M0 75Q38 48 81 67T180 52V101H0Z" class="jp-solid"/><path d="M0 69L14 36L26 60L43 12L64 59L89 26L108 59L123 5L148 52L169 30L182 55" opacity=".55"/>
   <path d="M55 53L79 33L103 53M61 49V72H97V49M65 59H74V67H65ZM80 71V57H91V71" stroke-width="2"/><path d="M8 86Q95 92 87 78" stroke-width="3" stroke-dasharray="2 7"/>`,
 white:`<path d="M8 13H168M8 89H168M17 4V98M156 4V98M35 80L104 20L148 59L76 54Z"/><circle cx="87" cy="49" r="34"/><path class="jp-path" pathLength="100" d="M17 89H156" stroke-width="4"/>`
};
const points={
 neon:[[26,58],[69,58],[107,38],[138,38],[181,38],[221,38],[253,38],[313,61]],
 file:[[45,72],[89,31],[124,62],[144,30],[54,42],[74,67],[100,45],[21,16]],
 cosmos:[[9,67],[39,20],[78,12],[123,29],[153,16],[148,67],[106,89],[42,83]],
 tide:[[54,32],[87,25],[102,52],[66,62],[54,71],[88,78],[105,69],[75,30]],
 aurora:[[69,63],[85,61],[22,23],[11,70],[133,18],[154,55],[161,13],[103,23]]
};
function graphic(id){
    const wide=id==='neon',w=wide?340:180;
    const dots=['bloom','chapel'].includes(id)?'':(points[id]||Array.from({length:8},(_,i)=>[14+i*21,87-i%2*5])).map(([x,y])=>
      `<circle class="jp-bead" cx="${x}" cy="${y}" r="${wide?5:3.25}"/>`).join('');
    return `<svg class="jp-drawing" aria-hidden="true" viewBox="0 0 ${w} 100" fill="none" stroke="currentColor" stroke-linejoin="round">${art[id]}${dots}</svg>`;
}
const signs={
 bloom:['花信','摘花笺'],neon:['NIGHT LINE','末班车'],file:['卷内目录','档案'],tide:['深蓝回声','潜航'],
 moon:['古堡来信','月相'],cosmos:['星穹','ORBIT'],summer:['风过教室','放学后'],chapel:['彩窗下的誓言','圣堂'],
 retro:['江畔电车','唱片'],dust:['余晖前哨','路线'],aurora:['北境长夜','足迹'],white:['白昼留白','VOL.']
};
const sequence={
 bloom:'face scale mode',neon:'scale mode face',file:'scale face mode',tide:'mode scale face',
 moon:'face mode scale',cosmos:'scale face mode',summer:'mode face scale',chapel:'face scale mode',
 retro:'mode scale face',dust:'scale mode face',aurora:'face mode scale',white:'scale face mode'
};
function makePlate(id,marks){
    const plate=element('div','jp-plate');
    plate.setAttribute('aria-hidden','true');
    const [name,sub]=signs[id];
    plate.innerHTML=graphic(id);
    plate.append(element('i','jp-sticker'),element('span','jp-kicker',sub),element('strong','jp-name',name),
        element('span','jp-count'),element('span','jp-percent'));
    if(marks)plate.classList.add('jp-collection');
    return plate;
}
export function illustrate(plate,state){
    if(!plate||!state)return;
    const count=state.book?.marks?.length||0;
    const progress=Math.min(100,Math.max(0,Math.round((state.position?.ratio||0)*100)));
    if(plate.dataset.percent!==String(progress)){
        plate.dataset.percent=progress;
        plate.style.setProperty('--jp-done',String(progress));
        plate.querySelector('.jp-percent').textContent=progress+'%';
    }
    if(plate.dataset.total!==String(count)){
        const gained=count>Number(plate.dataset.total);
        if(gained){
            plate.classList.remove('jp-added');
            requestAnimationFrame(()=>{if(plate.isConnected)plate.classList.add('jp-added')});
        }
        plate.dataset.total=count;
        plate.querySelector('.jp-count').textContent='书签 '+String(count).padStart(2,'0');
        plate.querySelectorAll('.jp-bead').forEach((e,i)=>e.classList.toggle('jp-lit',i<count));
        plate.classList.toggle('jp-filled',count>0);
    }
}

// Group the original controls. Keep their identities, labels, event delegation,
// help, file inputs, keyboard operation and tab order. No cloned controls.
function arrange(c,id,show){
    let box=c.querySelector('.jp-layout');
    if(!box&&!show)return;
    if(!box){
        const font=c.querySelector('#jt33-current-face'),note=c.querySelector('#jt3-mode-note');
        const group=(key,list)=>{
            const el=element('section','jp-'+key);
            el.append(...list);return el;
        };
        const mode=group('mode',[note.previousElementSibling.previousElementSibling,note.previousElementSibling,note]);
        const face=group('face',[font.previousElementSibling.previousElementSibling,font.previousElementSibling,font,font.nextElementSibling]);
        const scale=group('scale',[c.querySelector('.jt2-rows')]);
        box=element('div','jp-layout');
        box.append(mode,face,scale);c.prepend(box);
    }
    const compact=!document.body.classList.contains('jt2-desk');
    const order=compact&&['moon','summer','aurora'].includes(id)?(id==='summer'?'mode scale face':'face scale mode'):(sequence[id]||'mode face scale');
    if(box.dataset.layout===id&&box.dataset.order===order)return;
    box.dataset.layout=id;box.dataset.order=order;
    const groups=order.split(' ');
    for(const key of groups)box.append(box.querySelector('.jp-'+key));
    if(!show){
        box.replaceWith(...Array.from(box.children).flatMap(e=>Array.from(e.childNodes)));
    }
}
export function decoratePanel(panel,layout,p,s){
    const name=panel.dataset.page,id=layout.press||'';
    if(!['reading','toc','marks'].includes(name))return;
    const c=panel.querySelector('.jt2-content');
    let plate=c.querySelector('.jp-plate'),pick=c.querySelector('.jp-switch');
    if(name==='reading')arrange(c,id,!!id);
    if(plate?.dataset.id!==id){
        plate?.remove();pick?.remove();plate=null;pick=null;

        if(id){
            plate=makePlate(id,name==='marks');plate.dataset.id=id;
            if(name==='reading'){
                pick=selector(id,'mine');c.prepend(plate,pick);
            }else c.querySelector('.jt2-overview').before(plate);
        }
    }
    if(!id)return;
    if(pick){
        const mode=p.printLayouts?.[id]?.mode||'mine';
        pick.querySelector('select').value=mode;
        const face=c.querySelector('#jt33-current-face');
        if(face&&!face.hidden)face.textContent=faceById(layout.type.font).name;
    }
    illustrate(plate,s);
}
