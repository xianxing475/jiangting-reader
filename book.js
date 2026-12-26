import {cleanStage} from './stage-data.js';
import {read} from './host.js';
import {cleanMemory} from './memory.js';
import {division} from './chapter-prompt.js';
import {stamp} from './transcript.js';
import {chapterStamp} from './chapters.js';

const dayTable=v=>Object.fromEntries(Object.entries(v||{}).filter(([k,t])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number.isFinite(t)&&t>=0&&t<=86400).sort(([a],[b])=>a.localeCompare(b)).slice(-366));
export const empty=()=>({marks:[],chapters:[],archive:[],days:{},cursors:[],position:null,seconds:0,seen:0});
export function getBook(key){return cleanBook(key?read(key):null)}
export function cleanBook(v){
    if(!v)return empty();
    const rows=x=>Array.isArray(x)?x.filter(r=>r&&Number.isSafeInteger(r.id)&&r.id>=0&&typeof r.title==='string'&&typeof r.uid==='string').slice(0,1000):[];
    return {
        marks:rows(v.marks),chapters:rows(v.chapters),archive:rows(v.archive),days:dayTable(v.days),
        stage:v.stage?cleanStage(v.stage):undefined,
        intelligence:cleanMemory(v.intelligence),
        division:v.division?division(v.division):undefined,
        cursors:Array.isArray(v.cursors)?v.cursors.filter(s=>s&&typeof s.code==='string'&&Number.isFinite(s.fraction)).slice(0,8):[],
        position:v.position&&Number.isInteger(v.position.id)?v.position:null,
        seconds:Number.isFinite(v.seconds)?Math.max(0,v.seconds):0,
        seen:Number(v.seen)||0
    };
}

// Never retain an index after this operation. Edits, renumbering and swipes
// can mutate the same array in place. Most books only take the direct path.
export function resolveRecords(chat,items,chapters=false){
    let stamps,alternatives;
    const insert=(map,k,i)=>{
        if(!k)return;
        const hits=map.get(k);
        if(!hits)map.set(k,[i]);else if(hits.at(-1)!==i)hits.push(i);
    };
    const near=(a,n)=>{
        if(!a?.length)return -1;
        let lo=0,hi=a.length;
        while(lo<hi){
            const mid=(lo+hi)>>1;
            if(a[mid]<n)lo=mid+1;else hi=mid;
        }
        if(lo===0)return a[0];
        if(lo===a.length)return a.at(-1);
        return n-a[lo-1]<=a[lo]-n?a[lo-1]:a[lo];
    };
    const origin=m=>m?.swipe_info?.[0]?.send_date?chapterStamp(m):stamp(m);
    const swipes=(m,accept)=>{
        if(Array.isArray(m?.swipe_info))for(const v of m.swipe_info){
            if(v?.send_date&&accept(stamp({name:m.name,is_user:m.is_user,send_date:v.send_date})))return true;
        }
        return false;
    };
    function find(r){
        const n=r.id,m=chat[n];
        if(m&&(!r.stamp||stamp(m)===r.stamp||chapters&&(
            r.origin&&origin(m)===r.origin||swipes(m,s=>s===r.stamp))))return n;
        if(!r.stamp&&!r.origin)return -1;
        if(!stamps){
            stamps=new Map();alternatives=new Map();
            for(let i=0;i<chat.length;i++){
                const v=chat[i];if(!v)continue;
                insert(stamps,stamp(v),i);
                if(chapters){
                    insert(alternatives,'o'+origin(v),i);
                    swipes(v,s=>insert(alternatives,'s'+s,i));
                }
            }
        }
        const direct=near(stamps.get(r.stamp),n);
        if(!chapters||direct>=0)return direct;
        const a=near(alternatives.get('o'+r.origin),n),b=near(alternatives.get('s'+r.stamp),n);
        if(a<0||b<0)return Math.max(a,b);
        const x=Math.abs(a-n),y=Math.abs(b-n);
        return x===y?Math.min(a,b):x<y?a:b;
    }
    return items.map(r=>({...r,at:find(r)})).sort((a,b)=>
        (a.at<0?Infinity:a.at)-(b.at<0?Infinity:b.at)||(a.fraction||0)-(b.fraction||0));
}
