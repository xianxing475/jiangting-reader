import {read,write} from './state.js';
import {originals} from './palettes.js';
import {icon,node} from './ui.js';
import {field,action} from './dialogs.js';

const short=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const colors=new Set(originals.map(v=>v.id));
export function cleanLibrary(value){
    const entries={};
    const rows=Object.entries(value?.entries||{}).slice(0,5000);
    for(const [id,raw] of rows){
        if(!/^[a-z0-9]{1,8}\.[a-z0-9]{1,8}$/.test(id)||!raw)continue;
        const name=short(raw.name,36),group=short(raw.group,16),note=short(raw.note,72);
        const cover=colors.has(raw.cover)?raw.cover:'';
        if(name||group||note||cover)entries[id]={name,group,note,cover};
    }
    return {entries,private:value?.private===true,order:['recent','name','progress','pinned'].includes(value?.order)?value.order:'recent'};
}
export function bookplates(scope,dialog,listen,refresh){
    const key=scope+'.library34',grid=dialog.querySelector('.jt2-books');
    const bar=node('div','jt34-shelf-tools'),editor=node('section','jt34-book-edit');
    const groups=node('select'),sort=node('select'),status=node('small','jt2-muted');
    groups.setAttribute('aria-label','按书单筛选');sort.setAttribute('aria-label','排序方式');
    for(const [k,v] of [['recent','最近阅读'],['name','按书名'],['progress','按进度'],['pinned','珍藏在前']])sort.add(new Option(v,k));
    let model=cleanLibrary(read(key)),active=null,lastTop=0;
    function save(next){
        if(!write(key,next))return false;
        model=next;return true;
    }
    const privacy=action('隐藏头像',()=>{
        if(!save({...model,private:!model.private})){status.textContent='未能保存，请检查浏览器空间。';return}
        sync();refresh();
    });
    bar.append(groups,sort,privacy,status);
    dialog.querySelector('.jt2-filter').after(bar,editor);
    const mode=dialog.querySelector('[data-jt=organize]');
    function sync(){
        const selected=groups.value;
        const set=new Set(Object.values(model.entries).map(v=>v.group).filter(Boolean));
        const labels=Array.from(set).sort((a,b)=>a.localeCompare(b,'zh-Hans-CN'));
        groups.replaceChildren(new Option('全部书单',''),...labels.map(s=>new Option(s,s)));
        if(set.has(selected))groups.value=selected;
        sort.value=model.order;
        privacy.setAttribute('aria-pressed',String(model.private));
        privacy.textContent=model.private?'恢复头像':'隐藏头像';
        status.textContent='';
    }
    function done(){
        const old=active;
        active=null;editor.replaceChildren();editor.hidden=true;
        dialog.removeAttribute('data-editing');
        if(old){
            grid.scrollTop=lastTop;
            [...grid.querySelectorAll('[data-arrange]')].find(e=>e.dataset.arrange===old.token)?.focus({preventScroll:true});
        }
    }
    function arrange(value){
        done();bar.hidden=!value;mode.setAttribute('aria-pressed',String(value));
        mode.lastChild.textContent=value?'完成':'整理';
        dialog.toggleAttribute('data-managing',value);
        if(!value){
            const group=groups.value;groups.value='';
            if(group)refresh();
        }
        sync();
    }
    function edit(it){
        if(!it||bar.hidden)return;
        active=it;lastTop=grid.scrollTop;
        const old=model.entries[it.token]||{};
        dialog.setAttribute('data-editing','');
        editor.hidden=false;
        const name=field('自定义书名',old.name||'',36),tag=field('书单，例如「想读」',old.group||'',16);
        const note=field('封面小记',old.note||'',72);
        const list=node('datalist');list.id='jt34-categories';
        for(const v of groups.options)if(v.value)list.append(new Option(v.value,v.value));
        tag.setAttribute('list',list.id);
        const art=node('div','jt34-covers'),hint=node('small','jt2-muted','只改书房里的显示，留空恢复原名。');
        let cover=old.cover||'';
        const buttons=[];
        const select=v=>{cover=v;for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.cover===v))};
        for(const p of [{id:'',title:'默认'},...originals]){
            const b=action(p.title,()=>select(p.id),'jt2-chipbtn');
            b.dataset.cover=p.id;
            if(p.id){
                const image=node('img');image.src=new URL('art/'+p.id+'-mini.webp',import.meta.url).href;
                image.alt='';b.prepend(image);
            }else b.insertAdjacentHTML('afterbegin',icon('reset',19));
            art.append(b);buttons.push(b);
        }
        select(cover);
        const controls=node('div','jt34-meta');
        const commit=action('保存',()=>{
            if(active!==it)return;
            const next=cleanLibrary({...model,entries:{...model.entries,[it.token]:{name:name.value,group:tag.value,note:note.value,cover}}});
            if(!save(next)){hint.textContent='未能保存，请检查浏览器空间。';return}
            sync();groups.value='';refresh();done();
        },'jt2-filled');
        const reset=action('恢复默认',()=>{name.value=tag.value=note.value='';select('')});
        controls.append(reset,action('取消',done),commit);
        const heading=node('h3','','整理这本书');
        editor.append(heading,hint,name,tag,list,note,node('small','','封面'),art,controls);
        heading.tabIndex=-1;heading.focus({preventScroll:true});editor.scrollTop=0;
    }
    function decorate(tile,it){
        const b=node('button','jt34-edit');b.type='button';b.dataset.arrange=it.token;
        b.setAttribute('aria-label','整理 '+it.name);b.innerHTML=icon('edit',16);
        tile.append(b);
    }
    listen(groups,'change',refresh);
    listen(sort,'change',()=>{
        if(!save({...model,order:sort.value})){sort.value=model.order;status.textContent='排序未保存。'}
        refresh();
    });
    listen(dialog,'cancel',e=>{
        if(active){e.preventDefault();done()}
        else if(!bar.hidden){e.preventDefault();arrange(false)}
    });
    return {sync,edit,done,decorate,arrange,
        open(){model=cleanLibrary(read(key));groups.value='';arrange(false)},
        close(){done();bar.hidden=true;groups.replaceChildren()},
        toggle(){arrange(bar.hidden)},
        get editing(){return !!active},
        get managing(){return !bar.hidden},
        get group(){return groups.value},
        get order(){return model.order},
        get private(){return model.private},
        data:token=>model.entries[token]||{}
    };
}
