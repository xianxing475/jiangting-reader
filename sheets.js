import {bookKey,ctx,generating} from './state.js';

// Each optional sheet owns only its current dialog. The normal reader doesn't
// import the exporter, painter, inventory or interactive specimen on startup.
const factories={
    metrics:()=>import('./footprints.js').then(m=>m.createFootprints),
    postcard:()=>import('./postcard.js').then(m=>m.createPostcard),
    backup:()=>import('./migration.js').then(m=>m.createMigration),
    ink:()=>import('./ink-dialog.js').then(m=>m.createInkDialog),
    proof:()=>import('./proof.js').then(m=>m.createProof),
    storage:()=>import('./storage-center.js').then(m=>m.createStorageCenter)
};
export function deferredSheets(deps){
    const {prefs,enabled,pop,panels,notify,journal}=deps;
    const bound=new Map();
    let epoch=0;
    function cancel(){epoch++}
    async function open(id,arg){
        if(!Object.hasOwn(factories,id))return;
        if(generating()){notify('请等待本次回复结束。');return}
        const owner=journal.state().book,serial=++epoch,source=bookKey(prefs.scope,ctx());
        const page=panels.page(),active=pop.active(),location=prefs.target();
        const valid=()=>serial===epoch&&enabled()&&!generating()&&owner===journal.state().book&&source===bookKey(prefs.scope,ctx())&&
            location===prefs.target()&&page===panels.page()&&active===pop.active();
        try{
            if(!bound.has(id)){
                const factory=await factories[id]();
                if(!valid())return;
                bound.set(id,factory(deps));
            }
            if(valid())bound.get(id)(arg);
        }catch{
            if(serial===epoch&&enabled())notify('本页暂时未能打开，请重试或检查扩展文件。');
        }
    }
    return {open,cancel};
}
