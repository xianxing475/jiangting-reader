import {toolbar,mobileTools,patchView} from './views.js';
import {setupSearch} from './preferences.js';
import {texture} from './materials.js';
import {decoratePanel,illustrate,allowed} from './press.js';
import {hostValue,mirrorThemes} from './theme-names.js';
import {deferFrame,cancelWork} from './work.js';
import {generating,look,byId,clamp,ctx,hiddenTurn,defaults,defaultGrain,tools,readingPercent} from './state.js';
import {icon,btn,node,make,buildPanel,showPage,renderControls,text} from './ui.js';
import {createLibrary} from './library.js';
import {createPlans} from './plans.js';
import {elapsed} from './journal.js';
import {extraLooks,illustration} from './collection.js';

const entrances={
    cosmos:{scale:'.965',translate:'0 5px'},
    neon:{clipPath:'inset(0 0 62% 0)'},
    chapel:{scale:'.975 1',transformOrigin:'50% 0%'},
    moon:{translate:'0 -9px',scale:'1 .98'},
    bloom:{rotate:'1deg',translate:'-5px 7px'},
    summer:{rotate:'-.8deg',transformOrigin:'15% 0%',translate:'0 -6px'},
    tide:{translate:'0 12px',scale:'1 .985'},
    retro:{translate:'-13px 0'},
    file:{translate:'0 10px',rotate:'-.6deg'},
    dust:{translate:'12px 3px',rotate:'.4deg'},
    aurora:{clipPath:'inset(0 18% 0 18% round 12px)'},
    white:{}
};
const isList=name=>name==='toc'||name==='marks';
const format=n=>Number(n).toLocaleString('zh-CN');
const asPercent=r=>readingPercent(r)+'%';
// Invoked once per panel page change. Cover URLs resolve to the small,
// packaged thumbnails. Only the library's existing install action fetches art.
function createDiscovery(panel,styles,thumbnail,arrow){
    const content=panel.querySelector('.jt2-content');
    let backTo='art',position=0;
    const link=()=>{
        const b=document.createElement('button');
        b.type='button';
        b.dataset.jt='styles';
        b.className='jt-atlas-discover';
        b.setAttribute('aria-label','更多风格，'+styles.length+' 套特色风格，可预览，按需下载');
        const deck=document.createElement('span');
        deck.className='jt-atlas-covers';deck.setAttribute('aria-hidden','true');
        for(const id of ['bloom','neon','moon']){
            const item=styles.find(t=>t.id===id);
            if(!item)continue;
            const img=document.createElement('img');
            img.src=thumbnail(item);img.alt='';img.draggable=false;
            img.decoding='async';deck.append(img);
        }
        const label=document.createElement('span');
        label.className='jt-atlas-label';
        const name=document.createElement('strong'),note=document.createElement('small');
        name.textContent='更多风格';
        note.textContent=styles.length+' 套特色风格 · 先预览，按需下载';
        label.append(name,note);b.append(deck,label);
        b.insertAdjacentHTML('beforeend',arrow);
        return b;
    };
    return {
        leaving(name,previous){
            if(name==='styles'&&previous!=='styles'){
                backTo=previous==='plans'?'plans':'art';
                position=content.scrollTop;
            }
        },
        opened(name,previous){
            if(name==='plans'){
                const cards=panel.querySelector('#jt2-plans');
                if(cards&&!panel.querySelector('.jt-atlas-discover')){
                    const banner=link();
                    cards.after(banner);
                    // In landscape, half-height and very short windows let
                    // readers discover the entrance before the first scroll.
                    if(panel.dataset.sheet!=='preview'&&content.clientHeight&&
                        banner.getBoundingClientRect().bottom>content.getBoundingClientRect().bottom+content.scrollTop+1){
                        cards.before(banner);
                    }
                }
            }
            if(name==='styles'&&backTo==='plans'){
                const b=panel.querySelector('#jt2-title button');
                if(b){b.dataset.jt='plans';b.setAttribute('aria-label','返回搭配');b.title='返回搭配'}
            }
            if(previous==='styles'&&name===backTo){
                content.scrollTop=position;
                const link=panel.querySelector('.jt2-content [data-jt=styles]');
                link?.focus({preventScroll:true});
                if(link){
                    const e=link.getBoundingClientRect(),box=content.getBoundingClientRect();
                    if(e.bottom>box.bottom+1||e.top<box.top-1)link.scrollIntoView({block:'nearest',behavior:'instant'});
                }
            }
        }
    };
}

export function createPanels({modeView,pageGuide,recent,compact,panelChange,prefs,fonts,downloads,listen,enabled,journal,appearance,update,route,theme,notify}){
    const panel=buildPanel();
    const discovery=createDiscovery(panel,extraLooks,item=>illustration(item),icon('right',17));
    const font=make('input','jt2-font-upload',''),file=make('input','jt2-profile-upload','');
    for(const input of [font,file]){input.type='file';input.hidden=true}
    let fontTarget='font';
    function pickFont(key='font'){fontTarget=key;font.value='';font.click()}
    listen(font,'cancel',()=>{fontTarget='font'});
    // Mobile providers often label fonts as generic files. Check their bytes after picking.
    file.accept='.json,application/json';
    const q=sel=>panel.querySelector(sel),button=k=>q('[data-jt="'+k+'"]');
    const page=()=>panel.hidden?'':panel.dataset.page;
    const content=q('.jt2-content'),callout=q('#jt2-confirm'),alert=q('.jt2-alert');
    const type=()=>page()==='marks'?'marks':'chapters';
    setupSearch({panel,listen,open,compact});
    let scrolled=false;
    listen(content,'scroll',()=>{scrolled=content.scrollTop>0},{passive:true});
    let confirm=null,editing=null,rows=[],hits=[],first=0,max=0,alertTimer=0,scrubbing=false,selected=-2;
    function flash(str){
        clearTimeout(alertTimer);
        const heading=q('#jt2-title');
        const restoreTitle=()=>{
            if(!heading.dataset.label)return;
            heading.lastChild.textContent=heading.dataset.label;
            delete heading.dataset.label;
        };
        restoreTitle();
        const short=page()==='plans'&&str&&str.length<=14;
        alert.textContent=short?'':str;alert.hidden=!str||!!short;
        if(short){
            heading.dataset.label=heading.lastChild.textContent;
            heading.lastChild.textContent=str;
        }
        if(str)alertTimer=setTimeout(()=>{alert.hidden=true;restoreTitle()},2500);
    }
    function undoRemoval(restore){
        if(!restore)return;
        flash('');alert.hidden=false;
        const b=node('button','jt2-link','撤销');
        b.type='button';b.dataset.jt='undo-removal';
        alert.replaceChildren(node('span','','已删除'),b);
        b.addEventListener('click',e=>{
            e.stopPropagation();flash(restore()?'已恢复':'条目已变化，无法恢复。');
        },{once:true});
        alertTimer=setTimeout(()=>flash(''),8000);
    }
    function ask(message,yes){
        confirm=yes;callout.hidden=!yes;
        text('span',message||'',callout);
    }
    function focus(el){
        if(!el)return;
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    function nativeChoices(){
        const select=q('#jt2-themes'),source=byId('themes');if(!select||!source)return;
        const layout=appearance.get();
        mirrorThemes(source,select,prefs.linked()&&!layout.foreign?hostValue(source,look(layout.scheme)):source.value);
    }
    const library=createLibrary({panel,page,fonts,prefs,appearance,downloads,theme,themeReset:()=>route('original-ink'),notify,update,ask,listen});
    const plans=createPlans({route,prefs,fonts,downloads,appearance,panel,update,notify,open,ask,file,flash});
    // Keep the active chapter in the first 75 rendered entries even if
    // the earlier part of a long chat is excluded from model context.
    const batchSize=75;
    function more(earlier=false,amount=batchSize){
        const box=q('#jt2-index');
        if(!box)return;
        const anchor=earlier?box.querySelector('.jt2-index-row'):null;
        const top=anchor?.getBoundingClientRect().top;
        const begin=earlier?Math.max(0,first-amount):max;
        const end=earlier?first:Math.min(max+amount,hits.length),messages=ctx().chat;
        const fragment=document.createDocumentFragment();
        for(let i=begin;i<end;i++){
            const r=hits[i],row=node('div','jt2-index-row'),lost=r.at<0;
            row.dataset.floor=String(r.at);
            const main=node('button','jt2-place');main.type='button';main.dataset.jt='go-'+i;main.disabled=lost;
            main.title=lost?'原楼层已变动，请编辑重新定位。':r.quote||r.display||r.title;
            const idx=node('small','',lost?'失效':'#'+r.at);
            if(!lost&&hiddenTurn(messages[r.at])){
                idx.append(node('b','jt36-hidden-turn','隐'));
                main.title+=' · 已对模型隐藏，点此回看';
            }
            main.append(idx,node('span','',r.quote?(r.note?'批注 · ':'摘录 · ')+r.title:r.display||r.title));
            if(page()==='marks'&&document.body.dataset.jt33Inlay){
                const extra=String(r.note||r.quote||'').trim();
                if(extra&&extra!==r.title){
                    const summary=node('em','jt-folio-summary',Array.from(extra).slice(0,96).join(''));
                    main.append(summary);
                }
            }
            row.append(main);
            row.insertAdjacentHTML('beforeend',btn('edit-'+i,r.uid?'修改':'自定章名',icon('edit',16),'jt2-icon')+
                (r.uid?btn('remove-'+i,r.chapter?'恢复自动章名':'删除',icon('trash',16),'jt2-icon'):''));
            if(lost)row.classList.add('lost');
            fragment.append(row);
        }
        if(earlier){
            first=begin;box.prepend(fragment);
        }else{
            max=end;box.append(fragment);
        }
        box.querySelector('[data-jt=earlier]')?.remove();
        box.querySelector('[data-jt=more]')?.remove();
        if(first)box.insertAdjacentHTML('afterbegin',btn('earlier','查看更早章节','查看更早章节 · 前面还有 '+format(first)+' 章','jt2-wide'));
        if(max<hits.length)box.insertAdjacentHTML('beforeend',btn('more','查看更多','查看更多 · 还有 '+format(hits.length-max)+' 条','jt2-wide'));
        if(anchor)content.scrollTop+=anchor.getBoundingClientRect().top-top;
        selected=-2;highlight(journal.state().position.id);
    }
    function renderIndex(fresh=true){
        if(!isList(page()))return;
        const marks=page()==='marks',s=journal.state(),box=q('#jt2-index');
        if(fresh)rows=marks?journal.resolveList('marks'):journal.titles();
        const query=q('#jt2-query').value.trim().toLocaleLowerCase();
        hits=rows.filter(r=>!query||[r.title,r.display,r.note,r.quote].some(s=>typeof s==='string'&&s.toLocaleLowerCase().includes(query))||'#'+r.at===query||String(r.at)===query);
        const title=marks?'书签':'章节';
        text('#jt2-count',title+' · '+format(hits.length),panel);
        button('create').disabled=!s.available;
        const setup=button('chapter-settings');
        setup.disabled=!s.available||generating();
        setup.setAttribute('aria-pressed',String(!!s.book.division?.enabled));
        button('create').setAttribute('aria-label',marks?'添加书签':'添加章节');
        button('goto-floor').disabled=!s.available;
        q('#jt2-query').placeholder='搜索'+title+'或输入楼层号';
        const keep=fresh&&box.querySelector('.jt2-index-row')&&max>first;
        const amount=keep?Math.max(batchSize,max-first):batchSize;
        let near=-1;
        if(!keep&&!marks&&!query&&hits.length>batchSize){
            near=hits.length-1;
            while(near>=0&&(hits[near].at<0||hits[near].at>s.position.id))near--;
        }
        first=keep?Math.min(first,Math.max(0,hits.length-amount)):
            near>=batchSize?Math.min(hits.length-batchSize,near-Math.floor(batchSize/2)):0;
        box.replaceChildren();max=first;
        if(!hits.length)box.append(node('div','jt2-blank',!s.available?'打开角色聊天后，就能在这里整理故事。':
            query?'没有匹配项。输入楼层号并点击「定位」可直接跳转。':marks?
            '读到喜欢的地方，点「添加」给这段故事起个名字。':s.book.division?.enabled?'有了角色的正文回复，章节就会出现在这里。':'会自动识别章节名和 Markdown 标题，也可以给当前楼层添加章名。'));
        more(false,amount);
    }
    function highlight(id){
        if(id===selected)return;
        selected=id;
        const box=q('#jt2-index');if(!box)return;
        box.querySelector('.is-current')?.classList.remove('is-current');
        // A later, unloaded entry takes priority over the last visible row.
        if(max<hits.length&&hits[max].at>=0&&hits[max].at<=id)return;
        const row=[...box.children].reverse().find(r=>Number(r.dataset.floor)>=0&&Number(r.dataset.floor)<=id);
        if(row&&(page()==='toc'||+row.dataset.floor===id))row.classList.add('is-current');
    }
    function editor(r=null){
        if(!journal.state().available){notify('请先打开一段聊天。');return}
        const s=journal.state(),marks=page()==='marks';
        const input=q('#jt2-item-name'),floor=q('#jt2-item-id');
        const id=r&&r.at>=0?r.at:s.position.id;
        if(!marks&&!r&&s.book.division?.enabled)r=rows.find(row=>row.at===s.position.id&&row.chapter);
        editing=r?.uid||null;
        input.value=r?.title||'';
        input.placeholder=marks?'给书签起名':'输入章名';
        floor.value=id;floor.max=s.count-1;
        q('#jt2-editor').hidden=false;
        ask();focus(input);input.select();
    }
    function closeEditor(){
        const el=q('#jt2-editor');if(el)el.hidden=true;
        editing=null;
    }
    function save(){
        const n=q('#jt2-item-id');
        if(!n.value.trim()){notify('请输入楼层号。');focus(n);return}
        try{
            journal.edit(type(),q('#jt2-item-name').value,editing,+n.value);
            closeEditor();
            q('#jt2-query').value='';renderIndex();
            notify(page()==='toc'?'章名已保存':'已保存书签');
        }catch(e){notify(e.message)}
    }
    function jump(id,opts={}){
        if(!journal.state().available){notify('请先打开一段聊天。');return}
        if(!Number.isInteger(id)||id<0||id>=ctx().chat.length){notify('楼层范围为 0 至 '+(ctx().chat.length-1)+'。');return}
        route('jump',{id,opts});
    }
    function locate(){
        const v=q('#jt2-query').value.trim().replace(/^#\s*/,'');
        if(!/^\d+$/.test(v)){notify('请输入楼层号，例如 12。');focus(q('#jt2-query'));return}
        jump(Number(v),{fromIndex:page()});
    }
    function scrub(el,commit){
        const s=journal.state();if(!s.available)return;
        const r=Number(el.value)/1000;
        const floor=Math.min(s.count-1,Math.floor(r*s.count));
        scrubbing=!commit;
        text('#jt2-percent',asPercent(r),panel);el.style.setProperty('--pos',r*100+'%');
        el.setAttribute('aria-valuetext','第 '+floor+' 层，'+asPercent(r));
        if(commit)jump(floor,{fraction:clamp(r*s.count-floor,0,1),scrub:s.count===1?r:undefined,end:r===1});
        else text('.jt2-overview div','定位到 #'+floor,panel);
    }
    function paint(s){
        const name=page();if(!name)return;
        if(name==='story')text('[data-story-progress]',s.available?'第 '+s.position.id+' 层 · '+asPercent(s.position.ratio)+' · 已读 '+elapsed(s.book.seconds):'尚未打开聊天',panel);
        if(name==='companion')text('.jt33-progress',s.available?'第 '+s.position.id+' 层　·　'+asPercent(s.position.ratio)+'　·　已读 '+elapsed(s.book.seconds):'打开一个故事后可记录阅读进度',panel);
        if(name==='options'||name==='companion'){
            const k=q('.jt2-autobtn'),mode=s.auto?'pause':'auto';
            if(k.dataset.mode!==mode){
                k.dataset.mode=mode;k.innerHTML=icon(mode,16)+(s.auto?'暂停滚读':'开始滚读');
                k.setAttribute('aria-label',k.textContent);
            }
        }
        if(['reading','toc','marks'].includes(name))illustrate(q('.jp-plate'),s);
        if(!isList(name))return;
        const c=ctx();
        const title=c.groupId!=null&&c.groupId!==''?c.groups?.find(g=>g.id===c.groupId)?.name:c.name2;
        text('.jt2-overview span',s.available?title||'当前故事':'还没翻开故事',panel);
        if(!scrubbing){
            text('.jt2-overview div',s.busy?'正在定位…':s.available?'当前 #'+s.position.id+'　·　共 '+format(s.count)+' 层':'从书架选择角色或群聊',panel);
            const el=q('#jt2-progress'),ratio=s.position.ratio;
            el.disabled=!s.available||s.busy;
            el.value=String(Math.round(ratio*1000));el.style.setProperty('--pos',ratio*100+'%');
            el.setAttribute('aria-valuetext',asPercent(ratio));
            text('#jt2-percent',asPercent(ratio),panel);
        }
        text('.jt2-overview small','约 '+format(s.words)+' 字　·　已读 '+elapsed(s.book.seconds),panel);
        q('#jt2-resume').hidden=!s.restore;
        highlight(s.position.id);
    }
    function paperControls(){
        if(page()!=='art')return;
        const p=prefs.get();
        const sample=q('.jt36-swatches span+span');
        if(sample)sample.removeAttribute('style');
        q('[data-row=grain]').hidden=compact.options.lite||p.texture==='plain';
        const el=q('[data-range=grain]');
        if(el){
            el.value=String(p.grain);
            el.style.setProperty('--pos',p.grain+'%');
            el.setAttribute('aria-valuetext',p.grain+'%');
            el.closest('.jt2-row').querySelector('output').value=p.grain+'%';
        }
    }
    function controls(){
        if(!page())return;
        if(isList(page())){
            const section=q('#jt2-last'),notice=recent(),long=journal.longReply(notice?.id);
            if(page()==='toc')button('chapter-settings').disabled=!journal.state().available||generating();
            section.hidden=(!long&&!notice)||page()!=='toc';
            if(!section.hidden){
                section.dataset.reply=long?.code||'';
                const head=button('reply-head'),resume=button('reply-resume');
                head.textContent=notice?.unread?'读新内容':'从头读';
                head.title=notice?.unread?'从未读处开始':'从这条回复开头读';
                head.setAttribute('aria-label',head.title);
                resume.hidden=resume.disabled=!long?.cursor;
                text('strong',notice?'最新回复':'最近的长回复',section);
                text('small',notice?.label||(long.cursor?'上次读到 '+asPercent(long.progress):'#'+long.id),section);
            }
        }
        const l=appearance.get(),raw=prefs.get();
        if(page()==='fonts'){
            const chosen=l.press?l.type:raw,files=fonts.list();
            for(const sel of panel.querySelectorAll('[data-select]')){
                const id=chosen[sel.dataset.select];
                const sign=JSON.stringify([files.map(f=>f.id),id]);
                if(sel.dataset.jt37Files===sign)continue;
                sel.dataset.jt37Files=sign;
                for(const opt of [...sel.options])if(opt.value.startsWith('file.'))opt.remove();
                for(const f of files)sel.add(new Option(f.name,'file.'+f.id));
                if(id?.startsWith('file.')&&!fonts.label(id))sel.add(new Option('字体缺失 · 暂用默认',id));
            }
        }
        if(page()!=='plans')renderControls(panel,l.press?l.type:raw,l,compact.options);
        if(page()==='options'||page()==='preferences')modeView(panel);
        decoratePanel(panel,l,raw,journal.state());
        library.controls();plans.controls(page());nativeChoices();paint(journal.state());
        if(page()==='reading'){
            const which=l.press?l.type:raw;
            const custom=which.font?.startsWith('file.');
            if(custom){
                const title=fonts.label(which.font)||'文件缺失，暂用默认';
                const extra=q('#jt33-current-face');extra.hidden=false;extra.textContent='正文 · '+title;
            }
            const hint=q('.jt2-fontnote');
            if(hint&&custom){hint.hidden=false;hint.querySelector('small').textContent='管理全部本机字体';}
            const remove=button('forget-font');
            if(remove)remove.textContent='管理';
        }
        const role=button('role');
        if(role){
            role.setAttribute('aria-checked',String(prefs.linked()));role.disabled=!prefs.canLink();
            text('#jt2-role-state',prefs.linked()?'主题与排版已独立，关闭可恢复全局':prefs.canLink()?'当前跟随全局，群聊按群组保存':'打开一个角色或群聊后可用',panel);
        }
    }
    function open(name){
        if(!enabled())return;
        if(editValue)applyRange();
        const previous=page();
        discovery.leaving(name,previous);
        if(previous&&scrolled)content.scrollTop=0;
        scrolled=false;
        plans.clear();library.clear();
        panel.hidden=false;flash('');confirm=null;editing=null;scrubbing=false;
        showPage(panel,name,compact.matches,compact.touch,downloads);
        library.open(name);
        plans.page(name,previous);
        if(isList(name))renderIndex();
        panelChange();
        discovery.opened(name,previous);
        pageGuide(name);
        const fx=document.body.dataset.jtMotion;
        if(fx&&fx!=='off'&&content.animate){
            const target=previous?content:panel;
            const press=document.body.dataset.jtPress;
            const slide=previous?'6px 0':compact.matches?'0 14px':'12px 0';
            const start=fx==='soft'?{}:entrances[press]||{translate:slide};
            const end={opacity:1};
            if(start.translate)end.translate='0 0';
            if(start.scale)end.scale='1';
            if(start.rotate)end.rotate='0deg';
            if(start.clipPath)end.clipPath='inset(0)';
            if(start.transformOrigin)end.transformOrigin=start.transformOrigin;
            target.animate([{opacity:.48,...start},end],
                {duration:fx==='soft'?95:previous?145:195,easing:'cubic-bezier(.18,.72,.23,1)'});
        }
        if(name==='toc'){
            const row=q('.is-current');
            if(row&&row.offsetTop>content.clientHeight){
                const drop=row.offsetTop-content.clientHeight*.48;
                content.scrollTop=Math.max(0,drop);
            }
        }
    }
    function close(){
        if(panel.hidden)return;
        if(editValue)applyRange();
        plans.clear();library.clear();delete panel.dataset.sheet;
        panel.hidden=true;confirm=null;editing=null;rows=[];hits=[];scrubbing=false;
        panel.style.removeProperty('translate');
        pageGuide('');content.replaceChildren();flash('');
        if(enabled())panelChange();
    }
    function refresh(reason,arg){
        if(reason==='large'){
            if(!isList(page()))open('toc');
            ask('要额外载入约 '+format(arg.left)+' 层，可能需要一段时间。继续跳转吗？',()=>jump(arg.id,{...arg.options,confirmed:true}));
        }
        if(reason==='change'){
            library.clearSample();
            ask();closeEditor();
            if(q('[data-jt=undo-removal]'))flash('');
            if(q('#jt2-query'))q('#jt2-query').value='';
            first=max=0;
        }
        if(['saved','indexed','change'].includes(reason))renderIndex();
        paint(journal.state());
    }
    function orderAction(action,k){
        const mobile=compact.matches;
        if(!(mobile?mobileTools:tools).includes(k))return;
        const order=[...(mobile?prefs.get().phoneBar||toolbar:prefs.get().order||defaults)],i=order.indexOf(k);
        if(action==='keep'&&mobile&&i<0&&order.length>=5){flash('底栏最多五项，先取消一项再添加。');return}
        if(action==='keep'){
            if(i<0)order.push(k);else order.splice(i,1);
        }else{
            const j=action==='up'?i-1:i+1;
            if(i>=0&&j>=0&&j<order.length)[order[i],order[j]]=[order[j],order[i]];
        }
        prefs.patch(mobile?{phoneBar:order}:{order});update();
        button(action+'-'+k)?.focus({preventScroll:true});
    }
    function perform(b){
        const k=b.dataset.jt,layout=appearance.get(),p=layout.press?layout.type:prefs.get();
        const [action,key]=k.split('-'),idx=Number(key);
        if(k==='confirm'||k==='decline'){const yes=confirm;ask();if(k==='confirm')yes?.();return}
        if(k==='close'||k==='done'){close();return}
        if(b.dataset.device){compact.set(b.dataset.device,!compact.options[b.dataset.device]);return}
        if(b.dataset.toggle){
            const value=b.getAttribute('aria-checked')!=='true';
            if(b.dataset.view)prefs.patch(patchView(prefs.get(),{[b.dataset.view]:value}));
            else prefs.adjust(layout.press,{[b.dataset.toggle]:value});
            if(b.dataset.toggle==='resume'&&!value)journal.ignoreRestore();
            if(b.dataset.toggle==='paceMemory'&&!value)journal.resetPace();
            if(b.dataset.toggle==='dockNative')route('native-default',value);
            update();return;
        }
        if(b.dataset.seg){
            if(b.dataset.seg==='auto'&&b.dataset.choice!=='off')route('original-ink',true);
            if(b.dataset.choice==='local'){if(!fonts.name)pickFont();else open('fonts');return}
            prefs.adjust(layout.press,{[b.dataset.seg]:b.dataset.choice});update();return;
        }
        if(b.dataset.look){theme(b.dataset.look);return}
        if(['keep','up','down'].includes(action)){orderAction(action,key);return}
        if(library.perform(b)||plans.perform(b))return;
        if(action==='reply'){
            const notice=recent();
            if(notice&&key==='head'){route('recent');return}
            const long=journal.longReply(notice?.id);
            if(!long||long.code!==q('#jt2-last').dataset.reply){controls();notify('回复已变动，请重新选择。');return}
            if(key==='resume'&&long.cursor)jump(long.id,{...long.cursor,resume:true});
            else if(key==='head')jump(long.id);
            return;
        }
        if(['go','edit','remove'].includes(action)){
            const r=hits[idx];if(!r)return;
            if(action==='go')jump(r.at,{fromIndex:page(),display:r.display,fraction:r.fraction,segment:r.segment,part:r.part,title:r.title,chapter:r.chapter});
            else if(action==='edit'&&r.quote&&r.at>=0)route('note',r);
            else if(action==='edit')editor(r);
            else{
                const collection=type();
                ask(r.chapter?'清除「'+r.title+'」的手动改名，恢复自动章名？':'删除「'+r.title+'」？',()=>{const restore=journal.remove(collection,r.uid);closeEditor();undoRemoval(restore)});
            }
            return;
        }
        switch(k){
            case 'role':
                if(prefs.linked())ask('恢复全局外观并清除这张卡的独立排版？',()=>{prefs.link(false);update()});
                else{prefs.link(true,appearance.get().scheme);update();notify('此后外观调整只应用于当前角色或群聊。')}
                break;
            case 'clear-drafts':ask('清除星邪书房在本机保存的所有草稿？当前输入框的文字会保留。',()=>route(k));break;
            case 'smaller':case 'bigger':prefs.adjust(layout.press,{size:(p.size??appearance.get().base.size)+(k==='smaller'?-.5:.5)});update();break;
            case 'reset':
                if(layout.press&&layout.print!=='mine'&&p.prose!=='card'){
                    prefs.choosePrint(layout.press,'house',true);notify('已恢复这套风格的原配排版。');
                }else{prefs.resetType();notify('已恢复当前设备的默认排版。')}
                update();break;
            case 'reset-view':ask('仅恢复当前模式的显示设置？',()=>{prefs.patch(patchView(prefs.get()));update()});break;
            case 'reset-tools':
                if(compact.matches)prefs.patch({phoneBar:[...toolbar]});
                else{prefs.patch({order:[...defaults],dockNative:false});route('native-default',false)}
                update();break;
            case 'match-theme':route('original-ink');prefs.patch({art:'match',paper:'match',texture:'match',grain:defaultGrain,motion:false});update();break;
            case 'import-font':pickFont();break;
            case 'forget-font':open('fonts');break;
            case 'parent-page':q('#jt2-title [data-jt]')?.click();break;
            case 'goto-floor':locate();break;
            case 'recall':route(k,{query:q('#jt2-query')?.value||''});break;
            case 'more':more();break;
            case 'earlier':more(true);break;
            case 'create':editor();break;
            case 'editor-cancel':closeEditor();break;
            case 'editor-save':save();break;
            case 'dismiss-resume':journal.ignoreRestore();break;
            default:route(k,{fromPanel:true});
        }
    }
    let pendingRange=0,editValue=null,textureJob=0;
    // While scrubbing, draw only the small swatch. Commit the large reading surface on release.
    function previewGrain(el){
        const row=el.closest('.jt2-row'),v=Number(el.value);
        el.style.setProperty('--pos',v+'%');el.setAttribute('aria-valuetext',v+'%');
        row.querySelector('output').value=v+'%';
        const p=prefs.get(),layout=appearance.get();
        const sample=q('.jt36-swatches span+span');
        sample.style.setProperty('--tile',texture(p.texture,layout.paper,100,layout.night));
        sample.style.setProperty('--level',String(v/100));
        clearTimeout(textureJob);textureJob=setTimeout(applyRange,360);
    }
    function applyRange(){
        clearTimeout(textureJob);cancelWork(pendingRange);pendingRange=0;
        if(editValue&&enabled()&&editValue.target===prefs.target()){
            const {k,value,press:editValuePress}=editValue;editValue=null;
            if(editValuePress!==appearance.get().press)return;
            prefs.adjust(editValuePress,{[k]:value,...(k==='speed'?{pace:'manual'}:{})});update(k==='grain'?'paper':k!=='speed');
        }
    }
    listen(panel,'click',e=>{
        const b=e.target.closest('button[data-jt]');if(!b||b.disabled)return;
        e.stopPropagation();perform(b);
    });
    listen(panel,'input',e=>{
        const el=e.target,k=el.dataset.range;
        if(k){
            if(editValue?.k&&editValue.k!==k)applyRange();
            editValue={k,value:+el.value,target:prefs.target(),press:appearance.get().press};
            if(k==='grain')previewGrain(el);
            else if(!pendingRange)pendingRange=deferFrame(applyRange);
        }
        if(el.id==='jt2-query')renderIndex(false);
        if(el.id==='jt2-progress')scrub(el,false);
    });
    listen(panel,'change',e=>{
        const el=e.target,k=el.dataset.select||el.dataset.time;
        if(el.dataset.range==='grain'){if(editValue)applyRange();return}
        if(el.dataset.print&&allowed(el.dataset.print)){
            const choice=el.value;
            if(editValue)applyRange();
            const id=el.dataset.print;
            if(page()==='reading'&&id===appearance.get().press){
                prefs.choosePrint(id,choice);update();
            }else if(page()==='styles')library.chooseType(id,choice);
            return;
        }
        if(el.dataset.view){prefs.patch(patchView(prefs.get(),{[el.dataset.view]:el.value}));update();return}
        if(el.dataset.interface){compact.set(el.dataset.interface,el.value);return}
        if(el.id==='jt2-themes'){theme(el.value,true);return}
        if(k&&el.value){
            if(el.dataset.time&&el.value===prefs.get()[k==='morning'?'evening':'morning']){
                el.value=prefs.get()[k];notify('日间与夜间需要不同的开始时间。');return;
            }
            if(k==='paper')route('original-ink',el.value!=='match');
            if(k==='auto'&&el.value!=='off')route('original-ink',true);
            if(el.value==='local'){el.value=(appearance.get().type||prefs.get())[k];pickFont(k);return}
            prefs.adjust(appearance.get().press,{[k]:el.value});update(k==='prose'?'prose':k==='texture'?'paper':true);
        }
        if(el.id==='jt2-progress')scrub(el,true);
    });
    listen(panel,'pointercancel',()=>{scrubbing=false;paint(journal.state())});
    listen(panel,'keydown',e=>{
        e.stopPropagation();
        if(e.isComposing)return;
        if(e.key==='Escape'){e.preventDefault();if(confirm)ask();else if(q('#jt2-editor')&&!q('#jt2-editor').hidden)closeEditor();else if(!library.leaveView())close()}
        if(e.key!=='Enter')return;
        if(e.target.id==='jt2-query')locate();
        if(e.target.id==='jt2-scheme-name')perform(button('save-profile'));
        if(['jt2-item-name','jt2-item-id'].includes(e.target.id))save();
    });
    listen(font,'change',async()=>{
        const item=font.files[0],target=fontTarget;fontTarget='font';
        if(item)await fonts.add(item,target);
    });
    listen(file,'change',()=>{const item=file.files[0];file.value='';void plans.inspect(item)});
    return {panel,font,file,page,open,close,controls,paint,refresh,editor,flash,paperControls,
        destroy(){clearTimeout(textureJob);library.clear();cancelWork(pendingRange);clearTimeout(alertTimer);panel.remove();font.remove();file.remove()}};
}
