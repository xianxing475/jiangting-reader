import {node} from './ui.js';
import {action} from './dialogs.js';
import {read,generating} from './state.js';
const format=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n?Math.max(1,Math.ceil(n/1024))+' KB':'0 KB';
const size=s=>new Blob([s]).size;
function inventory(scope){
    const rows={books:[0,0],archive:[0,0],drafts:[0,0],settings:[0,0]};
    let last=0;
    for(const key of Object.keys(localStorage)){
        if(!key.startsWith(scope+'.'))continue;
        const s=localStorage.getItem(key);if(!s)continue;
        const name=key.slice(scope.length+1);
        let total=size(key)+size(s);
        const kind=name.startsWith('book.')?'books':name.startsWith('draft.')?'drafts':'settings';
        if(kind==='books'){
            const obj=read(key,{});
            const mem=obj?.intelligence,batch=mem?.batches;
            if(mem){
                const bytes=size(JSON.stringify(mem));total-=bytes;
                rows.archive[1]+=bytes;if(Array.isArray(batch))rows.archive[0]+=batch.length;
            }
        }
        if(name==='backupTime37')last=Number(read(key,0));
        rows[kind][0]++;rows[kind][1]+=Math.max(total,0);
    }
    return {rows,last};
}
export function createStorageCenter({pop,prefs,journal,fonts,downloads,route,toolsOnly,composer,studio}){
    return function open(){
        if(generating())return;
        pop.open('storage','本地数据',(main,end,dispose)=>{
            const summary=node('div','jt37-total'),area=node('div','jt37-entries');
            const notice=node('p','jt2-muted'),origin=node('small','jt2-muted'),last=node('small','jt2-muted');
            notice.setAttribute('role','status');
            let closed=false;
            dispose(()=>{closed=true});
            function go(k){pop.close();route(k,{fromPanel:true})}
            function row(title,units,bytes,button,run){
                const el=node('div','jt37-entry'),meta=node('div');
                meta.append(node('strong','',title),node('small','jt2-muted',units+' · '+format(bytes)));
                el.append(meta);if(run)el.append(action(button,run));area.append(el);
            }
            function draw(){
                if(closed)return;
                try{
                    const {rows,last:timestamp}=inventory(prefs.scope),local=fonts.list();
                    const fontBytes=local.reduce((s,f)=>s+(Number(f.size)||0),0);
                    const sum=Object.values(rows).reduce((a,v)=>a+v[1],0)+fontBytes+downloads.bytes();
                    summary.replaceChildren(node('span','','本机书房数据约'),node('strong','',format(sum)));
                    area.replaceChildren();
                    row('进度、书签与手记',rows.books[0]+' 篇',rows.books[1],'书签',()=>go('marks'));
                    row('智能档案与用量',rows.archive[0]+' 批',rows.archive[1],'本篇管理',journal.state().available?()=>studio.advanced():null);
                    row('书房草稿',rows.drafts[0]+' 份',rows.drafts[1],'清除',rows.drafts[0]?()=>confirmDrafts():null);
                    row('本地字体',local.length+' 个文件',fontBytes,toolsOnly()?'搭配方式':'管理',()=>go(toolsOnly()?'bridge':'fonts'));
                    row('下载风格',downloads.list().length+' 套',downloads.bytes(),toolsOnly()?'搭配方式':'管理',()=>go(toolsOnly()?'bridge':'styles'));
                    row('设置与方案',rows.settings[0]+' 项',rows.settings[1],'我的方案',toolsOnly()?null:()=>go('profiles'));
                    last.textContent=timestamp?'上次请求导出备份 · '+new Date(timestamp).toLocaleString():'本机暂未记录备份导出时间。';
                    if(!notice.textContent&&(!timestamp||Date.now()-timestamp>30*86400000)&&rows.books[0]>0)
                        notice.textContent='建议先导出私人备份，再更换设备或清理数据。';
                }catch{notice.textContent='无法完整读取站点存储。请检查浏览器权限。'}
            }
            function confirmDrafts(){
                notice.replaceChildren(node('span','','清除当前账号本机全部书房草稿？保留输入框，操作不能撤销。'),
                    action('取消',()=>{notice.replaceChildren()}),
                    action('确认清除',()=>{composer.clearDrafts();notice.replaceChildren();draw();if(area.isConnected)notice.textContent='清理后请核对草稿数量。'}));
            }
            main.append(summary,area,notice,last,origin,node('small','jt2-muted','书房统计按存储文本的 UTF-8 大小和本地文件大小估算，不含安装包、酒馆聊天和浏览器缓存。本站配额由各个应用共享。'));
            const backup=action('备份与迁移',()=>go('backup'),'jt2-filled');
            end.append(action('返回',()=>go(toolsOnly()?'preferences':'options')),backup);
            if(!journal.flush())notice.textContent='仍有记录未存盘，暂时不要刷新。';
            draw();downloads.ready.then(draw);
            if(navigator.storage?.estimate)navigator.storage.estimate().then(({quota,usage})=>{
                if(closed||!quota||!Number.isFinite(usage))return;
                origin.textContent='浏览器估算本站共用 '+format(usage)+' / '+format(quota)+'。'+(usage/quota>=.85?'空间紧张，建议先备份，再移除不使用的下载资源。':'');
            }).catch(()=>{});
            return backup;
        });
    };
}
