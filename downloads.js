// A download may only supply a pair of pinned WebP images. No markup, CSS, fonts or executable data.
import {resources,originals,plateRevision} from './resources.js';
import {extraLooks} from './collection.js';
const revision='92990a5e3e72986f0c520c0b77d296a5e461fffe';
const isPack=id=>resources[id]?.length>2;
export function fileStyle(size){
    return extraLooks.find(l=>resources[l.id][0]===size||originals[l.id][0]===size);
}
function sourcesFor(id){
    const rev=isPack(id)?plateRevision:revision;
    if(!rev)return [];
    const file=id+(isPack(id)?'.zip':'.webp');
    return [
        'https://raw.githubusercontent.com/xianxing475/jiangting-reader/'+rev+'/'+file,
        'https://cdn.jsdelivr.net/gh/xianxing475/jiangting-reader@'+rev+'/'+file
    ];
}
export const downloadLink=id=>sourcesFor(id)[0];
const badFile='请选择原版单套风格 ZIP，或旧版原画 WebP。';
async function validate(blob,[size,sha]){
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
    return blob;
}
async function unpack(id,source){
    const old=originals[id],pack=resources[id];
    if(source.size===old[0]){
        await validate(source,old);
        return {art:source.slice(0,old[0],'image/webp')};
    }
    if(!isPack(id))throw Error(badFile);
    // Only identical, precomputed image-only archives pass. Never interpret
    // paths, extract filesystem members, inflate blobs or execute remote code.
    await validate(source,pack);
    const [,,a,u,len]=pack;
    return {art:source.slice(a,a+old[0],'image/webp'),inlay:source.slice(u,u+len,'image/webp')};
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
    const sources=sourcesFor(id),count=sources.length;
    if(!count)throw Error('试用期请从本机选择这套风格的 ZIP。');
    let best=0,retry='';
    for(let attempt=0;attempt<sources.length;attempt++){
        if(signal.aborted)return;
        const base=sources[attempt],last=attempt>=count;
        progress?.(last?'重试中':attempt?'换源中':'连接中');
        const abort=new AbortController(),cancel=()=>abort.abort();
        let timeout,size=0,invalid=false;
        const arm=delay=>{clearTimeout(timeout);timeout=setTimeout(cancel,delay)};
        arm(last?20000:14000);
        const limit=setTimeout(cancel,45000);
        signal.addEventListener('abort',cancel,{once:true});
        try{
            const r=await fetch(base,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',mode:'cors'});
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
            return await unpack(id,blob);
        }catch{
            if(signal.aborted)return;
            if(!invalid&&size>=best&&(size||!retry)){retry=base;best=size}
        }finally{
            clearTimeout(timeout);clearTimeout(limit);signal.removeEventListener('abort',cancel);
            if(attempt===count-1&&retry&&!signal.aborted)sources.push(retry);
        }
    }
    throw Error('下载未完成。可重试，或从本机选择这套风格的'+(isPack(id)?' ZIP。':' WebP。'));
}
export function createDownloads(scope,changed,preferred=()=>[]){
    const urls=new Map(),layers=new Map(),sizes=new Map();
    const idle=()=>new Promise(done=>globalThis.requestIdleCallback?requestIdleCallback(()=>done(),{timeout:320}):setTimeout(done,25));
    let revision=0,disposed=false,job=null;
    function put(id,pair){
        if(disposed)return;
        for(const [cache,blob] of [[urls,pair?.art],[layers,pair?.inlay]]){
            if(cache.has(id))URL.revokeObjectURL(cache.get(id));
            if(blob)cache.set(id,URL.createObjectURL(blob));
            else cache.delete(id);
        }
        if(pair)sizes.set(id,pair.art.size+(pair.inlay?.size||0));else sizes.delete(id);
        revision++;
    }
    const known=id=>Object.prototype.hasOwnProperty.call(resources,id);
    const available=id=>!known(id)||urls.has(id);
    async function restore(v){
        if(disposed||!known(v?.id)||!(v.art instanceof Blob))return;
        try{
            const part=isPack(v.id)&&v.inlay instanceof Blob?resources[v.id].slice(4):null;
            const [pair,inlay]=await Promise.all([
                unpack(v.id,v.art),
                part?validate(v.inlay,part).catch(()=>null):null
            ]);
            // A newer decoration can fail its check independently of the panorama.
            if(inlay)pair.inlay=inlay.slice(0,part[0],'image/webp');
            put(v.id,pair);
        }catch{/* Ignore obsolete records. */}
    }
    const ready=(async()=>{
        try{
            const ids=(await storage(scope,'readonly',s=>s.getAllKeys())).filter(known);
            if(disposed)return;
            if(disposed||!ids.length)return;
            const load=async id=>{
                if(disposed)return;
                const value=await storage(scope,'readonly',s=>s.get(id));
                if(!disposed)await restore(value);
            };
            // Fetch blobs by key instead of materializing the whole art library on launch.
            const wanted=new Set(preferred().filter(known));
            await Promise.all(ids.filter(id=>wanted.has(id)).map(load));
            if(!disposed&&urls.size)changed();
            const shown=revision;
            for(const id of ids){
                if(disposed)return;
                if(wanted.has(id))continue;
                await idle();await load(id);
            }
            if(!disposed&&revision!==shown)changed();
        }catch{/* Private mode: the eight bundled themes keep working. */}
    })();
    const cancel=()=>{job?.abort();job=null};
    async function install(id,source,progress){
        if(!known(id)||disposed)throw Error(badFile);
        cancel();const mine=job=new AbortController();
        await ready;
        try{
            if(job!==mine||disposed)return false;
            if(!source&&layers.has(id))return true;
            const pair=source?await unpack(id,source):await fetchArt(id,mine.signal,progress);
            if(job!==mine||disposed)return false;
            if(!pair)throw Error(badFile);
            if(!pair.inlay&&layers.has(id))return true;
            progress?.('保存中');
            await storage(scope,'readwrite',s=>s.put({id,...pair},id),mine.signal);
            put(id,pair);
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
    return {ready,available,bytes:()=>Array.from(sizes.values()).reduce((n,v)=>n+v,0),install,remove,cancel,get revision(){return revision},
        url:id=>urls.get(id),inlay:id=>layers.get(id),
        canUpdate:id=>isPack(id)&&urls.has(id)&&!layers.has(id),
        list:()=>extraLooks.filter(item=>available(item.id)),
        dispose(){disposed=true;cancel();for(const map of [urls,layers]){for(const url of map.values())URL.revokeObjectURL(url);map.clear()}}};
}
