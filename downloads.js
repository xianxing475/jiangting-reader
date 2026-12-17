// A download may only supply a known picture. No markup, CSS, remote fonts or executable data.
import {resources} from './resources.js';
import {extraLooks} from './collection.js';
const revision='92990a5e3e72986f0c520c0b77d296a5e461fffe';
const mirrors=[
    'https://raw.githubusercontent.com/xianxing475/jiangting-reader/'+revision+'/',
    'https://cdn.jsdelivr.net/gh/xianxing475/jiangting-reader@'+revision+'/'
];
export const downloadLink=id=>mirrors[0]+id+'.webp';
const badFile='请选择与当前风格相符的原版 WebP 文件。';
async function validate(id,blob){
    const [size,sha]=resources[id];
    if(blob.size!==size)throw Error(badFile);
    if(globalThis.crypto?.subtle){
        const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
        if(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')!==sha)throw Error(badFile);
    }else{
        // Network-address ST pages can lack SubtleCrypto. Let Fetch check the
        // integrity of the same local bytes without sending the file anywhere.
        if(!('integrity' in Request.prototype))throw Error('当前浏览器无法校验文件，请使用 HTTPS 或本机地址。');
        const url=URL.createObjectURL(blob);
        try{
            const integrity='sha256-'+btoa(String.fromCharCode(...sha.match(/../g).map(s=>parseInt(s,16))));
            await (await fetch(url,{integrity})).arrayBuffer();
        }catch{throw Error(badFile)}finally{URL.revokeObjectURL(url)}
    }
    return blob.slice(0,blob.size,'image/webp');
}
function storage(scope,mode,run,signal){
    return new Promise((resolve,reject)=>{
        const request=indexedDB.open(scope+'.scenes33',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('art');
        request.onblocked=request.onerror=()=>reject(Error('无法打开本机风格库。'));
        request.onsuccess=()=>{
            const db=request.result,tx=db.transaction('art',mode);
            let result;
            const cancel=()=>{try{tx.abort()}catch{/* Already committed. */}};
            const finish=()=>{signal?.removeEventListener('abort',cancel);db.close()};
            tx.oncomplete=()=>{finish();resolve(result?.result)};
            tx.onabort=()=>{finish();reject(Error(signal?.aborted?'已取消下载。':'本机存储空间不足，原风格已保留。'))};
            if(signal?.aborted){cancel();return}
            signal?.addEventListener('abort',cancel,{once:true});
            try{result=run(tx.objectStore('art'))}catch{cancel()}
        };
    });
}
async function fetchArt(id,signal,progress){
    const [bytes]=resources[id];
    // The built-in mirrors supply the exact same pinned, hash-checked file.
    // Count an idle connection separately from a slow but advancing transfer.
    const sources=mirrors.slice();
    let best=0,retry='';
    for(let attempt=0;attempt<sources.length;attempt++){
        if(signal.aborted)return;
        const base=sources[attempt],last=attempt>=mirrors.length;
        progress?.(last?'重试中':attempt?'换源中':'连接中');
        const abort=new AbortController(),cancel=()=>abort.abort();
        let timeout,size=0,invalid=false;
        const arm=delay=>{clearTimeout(timeout);timeout=setTimeout(cancel,delay)};
        arm(last?20000:14000);
        const limit=setTimeout(cancel,45000);
        signal.addEventListener('abort',cancel,{once:true});
        try{
            const r=await fetch(base+id+'.webp',{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',mode:'cors'});
            if(!r.ok){
                if(r.status>=500||r.status===408)throw Error('连接中断');
                continue;
            }
            if(Number(r.headers.get('content-length'))>bytes)continue;
            let blob;
            if(!r.body?.getReader){
                blob=await r.blob();size=blob.size;
            }else{
                const stream=r.body.getReader(),chunks=[];let shown=-1;
                for(;;){
                    const part=await stream.read();if(part.done)break;
                    size+=part.value.length;
                    if(size>bytes){invalid=true;void stream.cancel();throw Error(badFile)}
                    chunks.push(part.value);
                    const percent=Math.min(99,Math.floor(size/bytes*100));
                    if(percent>shown){arm(14000);progress?.(percent+'%');shown=percent}
                }
                blob=new Blob(chunks);
            }
            if(size<bytes)throw Error('传输中断');
            invalid=true;
            return await validate(id,blob);
        }catch{
            if(signal.aborted)return;
            if(!invalid&&size>=best&&(size||!retry)){retry=base;best=size}
        }finally{
            clearTimeout(timeout);clearTimeout(limit);signal.removeEventListener('abort',cancel);
            if(attempt===mirrors.length-1&&retry&&!signal.aborted)sources.push(retry);
        }
    }
    throw Error('下载未完成。可重试，或从本机选择这套风格的 WebP。');
}
export function createDownloads(scope,changed){
    const urls=new Map();
    let revision=0,disposed=false,job=null;
    function put(id,blob){
        if(disposed)return;
        if(urls.has(id))URL.revokeObjectURL(urls.get(id));
        if(blob)urls.set(id,URL.createObjectURL(blob));
        else urls.delete(id);
        revision++;
    }
    const known=id=>Object.prototype.hasOwnProperty.call(resources,id);
    const available=id=>!known(id)||urls.has(id);
    const ready=(async()=>{
        try{
            // A single IDB read for the installed pictures only. No network probes.
            const entries=await storage(scope,'readonly',s=>s.getAll());
            for(const v of entries)if(known(v?.id)&&v.art instanceof Blob){
                try{put(v.id,await validate(v.id,v.art))}catch{/* Ignore obsolete data. */}
            }
            if(!disposed&&urls.size)changed();
        }catch{/* Private mode: the eight bundled themes keep working. */}
    })();
    const cancel=()=>{job?.abort();job=null};
    async function install(id,source,progress){
        if(!known(id)||disposed)throw Error(badFile);
        cancel();const mine=job=new AbortController();
        await ready;
        try{
            if(job!==mine||disposed)return false;
            const art=source?await validate(id,source):await fetchArt(id,mine.signal,progress);
            if(job!==mine||disposed)return false;
            progress?.('保存中');
            await storage(scope,'readwrite',s=>s.put({id,art},id),mine.signal);
            put(id,art);
            if(!disposed)changed();
            return job===mine&&!disposed;
        }finally{if(job===mine)job=null}
    }
    async function remove(id){
        if(!known(id)||disposed)return;
        cancel();await ready;
        await storage(scope,'readwrite',s=>s.delete(id));
        put(id,null);
        if(!disposed)changed();
    }
    return {ready,available,install,remove,cancel,get revision(){return revision},
        url:id=>urls.get(id),list:()=>extraLooks.filter(item=>available(item.id)),
        dispose(){disposed=true;cancel();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear()}};
}
