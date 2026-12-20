import {bookKey,ctx,read,readingPercent} from './state.js';
import {node} from './ui.js';
import {action} from './dialogs.js';
import {elapsed} from './journal.js';

const pad=n=>String(n).padStart(2,'0');
const calendar=now=>Array.from({length:28},(_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-27+i,12);
    return {key:[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),day:d.getDate(),week:'日一二三四五六'[d.getDay()]};
});
const natural=n=>Number.isFinite(n)?Math.max(0,n):0;
const time=n=>n<60?Math.floor(n)+' 秒':n<3600?Math.floor(n/60)+' 分':elapsed(n);
export function createFootprints({prefs,pop,journal,route,update}){
    return function footprints(){
        journal.flush();
        pop.open('metrics','阅读足迹',(main,end,dispose)=>{
            const state=journal.state(),prefix=prefs.scope+'.book.',here=bookKey(prefs.scope,ctx());
            const days=calendar(new Date()),totals=new Map(days.map(d=>[d.key,0]));
            const header=node('div','jt34-numbers'),chart=node('div','jt34-calendar');
            const tip=node('p','jt34-tip'),legend=node('small','jt34-locator');
            chart.setAttribute('aria-label','最近 28 天的阅读时长');
            legend.setAttribute('role','status');
            const top=node('div','jt34-meta'),title=node('strong','','最近四周');
            let local=false,closed=false,job=0;
            const swap=action('只看本篇',()=>{local=!local;load()});
            swap.hidden=!here;top.append(title,swap);
            const content=node('div','jt34-metric-detail');
            const option=action('',()=>{
                prefs.patch({keepTime:!prefs.get().keepTime});update();sync();
            });
            const postcard=action('做纪念卡',()=>route('postcard',{back:footprints}),'jt2-filled');
            function sync(){
                const on=prefs.get().keepTime;
                option.textContent=on?'暂停计时':'继续计时';
                tip.textContent=(on?'仅在本机记录，离开页面或静置两分钟后暂停。':'时长已暂停记录，已有足迹保留。')+'日历从 1.1 开始，旧版累计时长仍在。';
            }
            main.append(header,top,chart,legend,content,tip);
            end.append(option,postcard);
            dispose(()=>{clearTimeout(job);closed=true});
            function load(){
                clearTimeout(job);sync();
                swap.textContent=local?'看全部':'只看本篇';
                let keys=[];
                try{keys=local?[here]:Object.keys(localStorage).filter(k=>k.startsWith(prefix))}
                catch{tip.textContent='浏览器暂时无法读取本机记录。'}
                if(here&&!keys.includes(here))keys.push(here);
                let seconds=0,books=0,marks=0,notes=0,files=0,pos=0;
                for(const d of days)totals.set(d.key,0);
                function render(){
                    const recent=days.slice(-7).reduce((n,d)=>n+totals.get(d.key),0);
                    const today=totals.get(days.at(-1).key);
                    header.replaceChildren();
                    const items=[['今天',time(today)],['近七天',time(recent)],[local?'本篇累计':'累计',time(seconds)]];
                    for(const [label,value] of items){
                        const cell=node('div','');cell.append(node('small','',label),node('strong','',value));header.append(cell);
                    }
                    chart.replaceChildren();
                    for(const d of days.slice(0,7))chart.append(node('small','','周'+d.week));
                    let picked;
                    for(const d of days){
                        const t=totals.get(d.key),label=d.key.slice(5).replace('-',' 月 ')+' 日 · '+time(t);
                        const b=action(String(d.day),()=>{
                            picked?.removeAttribute('aria-current');picked=b;
                            picked.setAttribute('aria-current','date');legend.textContent=label;
                        },'jt34-day');
                        b.dataset.level=String(!t?0:t<300?1:t<1200?2:t<3600?3:4);
                        b.setAttribute('aria-label',label);b.title=label;chart.append(b);
                        if(d===days.at(-1)){picked=b;b.setAttribute('aria-current','date');legend.textContent=label}
                    }
                    const facts=local?['读至 '+readingPercent(state.position.ratio)+'%',state.count+' 层','全文约 '+state.words.toLocaleString()+' 字']:
                        ['读过 '+books+' 篇','近四周阅读 '+[...totals.values()].filter(v=>v>=1).length+' 天'];
                    content.textContent=facts.join('　')+'\n'+marks+' 枚书签　'+notes+' 条批注　'+files+' 份档案';
                }
                function step(){
                    if(closed)return;
                    const start=performance.now();
                    while(pos<keys.length){
                        const k=keys[pos++],book=k===here?state.book:read(k);
                        if(book){
                            const t=natural(book.seconds);
                            seconds+=t;if(t>0||book.position)books++;
                            if(Array.isArray(book.marks)){
                                marks+=book.marks.length;notes+=book.marks.filter(m=>m?.note).length;
                            }
                            if(Array.isArray(book.archive))files+=book.archive.length;
                            if(book.days)for(const d of days)totals.set(d.key,totals.get(d.key)+natural(book.days[d.key]));
                        }
                        if(performance.now()-start>=5){job=setTimeout(step,12);return}
                    }
                    render();
                }
                step();
            }
            load();return swap.hidden?postcard:swap;
        });
    };
}
