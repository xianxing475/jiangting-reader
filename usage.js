// A request is paid for at dispatch, even if its result is unusable.
// The durable pause is released only by a successful, atomic book write.
export const sizes=[125,250,500,1000];
export const maxBatches=sizes.at(-1);
export function localDay(date=new Date()){
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
const integer=x=>Number.isSafeInteger(x)&&x>=0?x:0;
export function quotaFields(v,privateCopy=false){
    const capacity=sizes.includes(v?.capacity)?v.capacity:250;
    const limit=Math.min(500,integer(v?.dailyLimit));
    const day=!privateCopy&&v?.day===localDay()?v.day:'';
    return {capacity,dailyLimit:limit,day,today:day?integer(v.today):0,
        todayInput:day?integer(v.todayInput):0,todayOutput:day?integer(v.todayOutput):0};
}
export function daily(state){
    const q=quotaFields(state);
    return {...q,full:q.dailyLimit>0&&q.today>=q.dailyLimit};
}
export function reserve(state,length,now=Date.now()){
    const one=daily(state);
    if(one.full)return null;
    return {...state,day:localDay(),today:one.today+1,todayInput:one.todayInput+length,
        todayOutput:one.todayOutput,calls:state.calls+1,last:now,chars:state.chars+length,
        paused:true};
}
export function received(state,raw){
    const length=String(raw||'').length;
    return {...state,outputs:state.outputs+length,
        todayOutput:(state.todayOutput||0)+(state.day===localDay()?length:0)};
}
export function quotaSummary(st){
    const q=daily(st);
    return '本聊天今日 '+q.today+(q.dailyLimit?' / '+q.dailyLimit:'')+' 次 · 输入 '+q.todayInput+'、输出 '+q.todayOutput+
        ' 字符。累计 '+st.calls+' 次，输入 '+st.chars+'、输出 '+st.outputs+' 字符。按本地日期计算，字符数不等于计费 Token。';
}
