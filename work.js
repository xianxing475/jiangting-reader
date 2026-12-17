// One-shot work should not sit behind a throttled or stalled animation frame.
// Continuous scrolling deliberately keeps its own display-synced clock.
let rescues=0;
export function deferFrame(run,limit=80){
    const token={frame:0,timer:0,done:false};
    const finish=late=>{
        if(token.done)return;
        cancelWork(token);
        if(late&&!document.hidden)rescues++;
        run();
    };
    token.frame=requestAnimationFrame(()=>finish(false));
    token.timer=setTimeout(()=>finish(true),limit);
    return token;
}
export function cancelWork(token){
    if(!token||token.done)return;
    token.done=true;cancelAnimationFrame(token.frame);clearTimeout(token.timer);
}
export function workStats(){
    const base=rescues;
    let batches=0,scans=0,peak=0,recent=0;
    return {
        record(count,start){
            if(!count)return;
            batches++;scans+=count;recent=performance.now()-start;
            peak=Math.max(peak,recent);
        },
        read(){
            return {batches,scans,lastMs:+recent.toFixed(1),peakMs:+peak.toFixed(1),fallbacks:rescues-base};
        }
    };
}
