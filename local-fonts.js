import {read,write,hash} from './host.js';
import {fontRoles,isFileFont,fontVariable,fontFamilyName} from './collection.js';
// Keep the original database version and 'current' key readable by older clients.
// Only inactive files have a second key. The index and the swap commit atomically.
function fontData(database,request,write=false){
    return new Promise((resolve,reject)=>{
        const open=indexedDB.open(database,1);
        open.onupgradeneeded=()=>open.result.createObjectStore('font');
        open.onerror=()=>reject(open.error);
        open.onblocked=()=>reject(new Error('busy'));
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('font',write?'readwrite':'readonly');
            let result;
            tx.oncomplete=()=>{db.close();resolve(result?.())};
            tx.onabort=()=>{db.close();reject(tx.error||new Error('quota'))};
            try{result=request(tx.objectStore('font'))}catch(err){tx.abort();reject(err)}
        };
    });
}
export function fontStore(scope,onChange,alert){
    let face=null,active=null,file=null,items=[],ticket=0,disposed=false,queue=Promise.resolve();
    const flag=scope+'.font',indexKey='library33';
    const describe=f=>({id:hash([f.name,f.size,f.lastModified].join('/')),name:f.name,size:f.size});
    const key=id=>'face:'+id;
    class FontError extends Error{}
    async function readFont(f){
        if(!f?.size)throw new FontError('文件为空或不可用，请下载到本机后重选。');
        if(f.size>48*1024*1024)throw new FontError('字体超过 48 MB，请选择小一些的文件。');
        // Some mobile document providers expose a temporary file or omit Blob.arrayBuffer.
        try{return await f.arrayBuffer()}catch{
            try{
                return await new Promise((resolve,reject)=>{
                    const reader=new FileReader();
                    reader.onload=()=>resolve(reader.result);
                    reader.onabort=reader.onerror=()=>reject(reader.error);
                    reader.readAsArrayBuffer(f);
                });
            }catch{throw new FontError('无法读取文件，请先保存到本机「下载」再导入。')}
        }
    }
    async function decode(bytes,name='JiangtingStudyLocal'){
        const tag=String.fromCharCode(...new Uint8Array(bytes,0,Math.min(4,bytes.byteLength)));
        const type=new Map([['\x00\x01\x00\x00','ttf'],['true','ttf'],['OTTO','otf'],['ttcf','collection'],['wOFF','woff'],['wOF2','woff2']]).get(tag);
        if(!type){
            if(tag.startsWith('PK'))throw new FontError('这是压缩包，请解压后选择里面的字体文件。');
            throw new FontError('未识别到字体，请选择 TTF、OTF、WOFF、WOFF2 或字体合集。');
        }
        if(bytes.byteLength<12||((type==='woff'||type==='woff2')&&new DataView(bytes).getUint32(8)>bytes.byteLength))
            throw new FontError('字体文件不完整，请重新下载后导入。');
        if(!globalThis.FontFace||!document.fonts?.add)throw new FontError('当前浏览器不支持本地字体，请换用新版浏览器。');
        try{return await new FontFace(name,bytes).load()}catch{
            // Use the browser's URL loader on engines that reject binary FontFace sources.
            let url;
            try{
                url=URL.createObjectURL(new Blob([bytes],{type:'font/'+type}));
                return await new FontFace(name,'url("'+url+'")').load();
            }catch{
                throw new FontError(type==='collection'?'浏览器无法打开这套字体合集，请改用单独的 TTF 或 OTF。':'浏览器无法解析该字体，请重新下载或换一个版本。');
            }finally{if(url)URL.revokeObjectURL(url)}
        }
    }
    const load=async(f,name)=>decode(await readFont(f),name);
    // Only the four visible roles (plus a transient preview) need live faces.
    // The legacy 'current' file stays in place for users upgrading from 1.5.
    const live=new Map(),loading=new Map(),failed=new Set();
    let used=new Set(),extra=new Set(),changeQueued=false;
    function release(token){
        const old=live.get(token);
        if(old&&old!==face)document.fonts.delete(old);
        live.delete(token);
        document.body.style.removeProperty(fontVariable(token));
    }
    function applyRole(token,f){
        if(disposed||!used.has(token)&&!extra.has(token))return;
        if(f!==face)document.fonts.add(f);
        live.set(token,f);
        document.body.style.setProperty(fontVariable(token),'"'+f.family+'",var(--jt-serif)');
    }
    function reconcile(){
        if(disposed)return;
        const wanted=new Set([...used,...extra]);
        for(const key of live.keys())if(!wanted.has(key))release(key);
        for(const token of wanted){
            if(live.has(token)||loading.has(token)||failed.has(token))continue;
            const id=token.slice(5);
            if(!items.some(i=>i.id===id))continue;
            if(id===active?.id&&face){applyRole(token,face);continue}
            const nonce={};loading.set(token,nonce);
            enqueue(async()=>{
                if(loading.get(token)!==nonce)return;
                try{
                    const source=await readFile(id);
                    if(!source)return;
                    const f=await load(source,fontFamilyName(token));
                    if(!disposed&&loading.get(token)===nonce)applyRole(token,f);
                }catch{
                    if(!disposed&&loading.get(token)===nonce){failed.add(token);alert('一款分项字体未能恢复，暂用默认字形。')}
                }finally{
                    if(loading.get(token)===nonce)loading.delete(token);
                    if(!disposed&&live.has(token)&&!changeQueued){
                        changeQueued=true;queueMicrotask(()=>{changeQueued=false;if(!disposed)onChange(false)});
                    }
                }
            });
        }
    }
    function activate(p,preview=false){
        const current=new Set(['font',...fontRoles.map(([k])=>k)].map(k=>p?.[k]).filter(isFileFont));
        for(const token of loading.keys())if(!(preview?used:extra).has(token)&&!current.has(token))loading.delete(token);
        if(preview)extra=current;else used=current;
        reconcile();
    }
    function replace(next,item,source){
        for(const [key,val] of live)if(val===face||key==='file.'+item?.id)release(key);
        loading.clear();failed.clear();
        if(face)document.fonts.delete(face);
        face=next;active=item;file=source;
        if(face)document.fonts.add(face);
        reconcile();
    }
    function enqueue(run){
        const task=queue.then(()=>{if(!disposed)return run()});
        queue=task.catch(()=>{});
        return task;
    }
    const readFile=id=>id===active?.id?Promise.resolve(file):fontData(scope,store=>{
        const value=store.get(key(id));return ()=>value.result;
    });
    async function restore(){
        const id=++ticket;
        try{
            const saved=read(flag);
            let result=saved===false?{}:await fontData(scope,store=>{
                const value=store.get('current'),index=store.get(indexKey);
                return ()=>({file:value.result,index:index.result});
            });
            if(!result.file&&saved===null&&read('jiangting.reader.v1.hasFont')===1){
                result.file=await fontData('jiangting.reader.v1',store=>{const op=store.get('current');return ()=>op.result});
            }
            if(disposed||ticket!==id)return;
            const list=Array.isArray(result.index)?result.index.filter(v=>v&&typeof v.name==='string'&&/^[a-z0-9]+[.][a-z0-9]+$/.test(v.id)):[];
            items=list;
            if(!result.file)return;
            const item=describe(result.file);
            items=[item,...items.filter(v=>v.id!==item.id)];
            const loaded=await load(result.file);
            if(!disposed&&ticket===id){replace(loaded,item,result.file);onChange(false)}
        }catch{if(!disposed&&ticket===id)alert('本地字体无法恢复，文件仍保存在此设备。')}
    }
    async function choose(source,picked='font',importing=false){
        const id=++ticket;
        let next;
        if(file&&file===source){onChange(picked);return}
        try{
            const bytes=await readFont(source);
            // Store a self-contained copy, independent of the file picker and its permissions.
            if(importing)source=new File([bytes],source.name||'本地字体',{type:source.type,lastModified:source.lastModified});
            next=await decode(bytes);
        }catch(e){
            if(!disposed&&id===ticket)alert(e instanceof FontError?e.message:'无法读取字体，请保存到本机后重试。');
            return;
        }
        if(disposed||id!==ticket)return;
        const item=describe(source),list=[item,...items.filter(v=>v.id!==item.id)];
        try{
            await fontData(scope,store=>{
                if(file&&active.id!==item.id)store.put(file,key(active.id));
                store.put(source,'current');store.delete(key(item.id));store.put(list,indexKey);
            },true);
            write(flag,true);
        }catch(e){
            // A failed swap must not replace the last usable saved font.
            if(!disposed)alert(e.name==='QuotaExceededError'?'本机空间不足，请释放空间后重试。':'无法保存字体，请检查浏览器的站点存储权限和可用空间。');
            return;
        }
        if(disposed||id!==ticket)return;
        items=list;replace(next,item,source);
        try{onChange(picked)}catch{alert('字体已保存，应用失败，请刷新后在「更多字体」中重选。');return}
        if(importing)alert('已导入并应用本地字体。');
    }
    async function remove(id){
        if(!id||!items.some(i=>i.id===id))return;
        const next=items.filter(i=>i.id!==id),swap=id===active?.id;
        try{
            const other=swap&&next[0]?await readFile(next[0].id):null;
            if(swap&&next[0]&&!other)throw Error('missing');
            const loaded=other?await load(other):null;
            if(disposed)return;
            await fontData(scope,store=>{
                if(swap){
                    if(other){store.put(other,'current');store.delete(key(next[0].id))}
                    else store.delete('current');
                }
                store.delete(key(id));store.put(next,indexKey);
            },true);
            if(disposed)return;
            items=next;
            loading.delete('file.'+id);release('file.'+id);
            if(swap){replace(loaded,next[0]||null,other);write(flag,!!other)}
            onChange(false);
        }catch{if(!disposed)alert('移除失败，字体库未变。')}
    }
    return {
        get name(){return active?.name||''},
        get current(){return active?.id},
        list:()=>items.slice(),activate,
        label:token=>items.find(i=>'file.'+i.id===token)?.name,
        isLoaded:token=>live.has(token),
        restore:()=>enqueue(restore),add:(f,role='font')=>enqueue(()=>choose(f,role,true)),
        pick:id=>enqueue(async()=>{
            if(!items.some(i=>i.id===id))return;
            try{await choose(await readFile(id))}catch{alert('此字体在本机不可用。')}
        }),
        preview:async id=>items.some(i=>i.id===id)?load(await readFile(id),'JiangtingStudyPreview'):null,
        remove:(id=active?.id)=>enqueue(()=>remove(id)),
        dispose(){disposed=true;++ticket;for(const k of live.keys())release(k);replace(null,null,null);items=[]}
    };
}
