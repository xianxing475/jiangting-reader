// Optional enhancement. Even a missing stage module leaves reading, editing,
// themes and the host's send/stop controls available.
import {ctx,bookKey,read,generating} from './state.js';
export function stageLoader(deps){
    let instance=null,pending=null,stopped=false,epoch=0,request=0,idle=0,bad=false;
    const {enabled,audit,notify,prefs,journal}=deps;
    const report=()=>{
        if(!bad)audit.log('入戏组件暂不可用，保留原有阅读功能','warn');
        bad=true;
    };
    function load(){
        if(instance)return Promise.resolve(instance);
        if(!pending)pending=import('./stage.js').then(module=>{
            if(stopped)return;
            instance=module.createStage(deps);
            return instance;
        }).catch(report).finally(()=>{pending=null});
        return pending;
    }
    function sync(){
        if(!enabled()||stopped)return;
        if(instance){instance.sync();return}
        if(deps.panels.page()){
            const button=deps.panels.panel.querySelector('[data-jt=parallel]');
            if(button){
                const opts=read(prefs.scope+'.scene38',{});
                button.hidden=opts?.enabled===false||opts?.compare===false;
            }
        }
        if(bad||idle||read(prefs.scope+'.scene38',{})?.enabled===false)return;
        const token=epoch;
        idle=setTimeout(async()=>{
            idle=0;
            if(!enabled()||token!==epoch||!journal.state().available)return;
            const stage=await load();
            if(enabled()&&token===epoch)stage?.sync();
        },0);
    }
    async function open(id,arg){
        if(generating()){notify('回复完成后可打开入戏。');return}
        const owner=journal.state().book,where=bookKey(prefs.scope,ctx()),token=++request;
        const stage=await load();
        if(stopped||!enabled()||token!==request||owner!==journal.state().book||where!==bookKey(prefs.scope,ctx()))return;
        if(!stage){notify('入戏组件未能载入，请检查扩展文件。');return}
        try{await stage.open(id,arg)}catch{
            report();if(enabled()&&token===request)notify('本次无法打开，请返回正文后重试。');
        }
    }
    function clear(){
        request++;epoch++;clearTimeout(idle);idle=0;
        instance?.clear();
    }
    return {sync,open,clear,cancel(){request++;instance?.cancel()},destroy(){stopped=true;clear();instance?.destroy()}};
}
