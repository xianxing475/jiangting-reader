import {selector,specimen as typePage} from './press.js';
import {family as localFamily} from './collection.js';
import {read,write,look,ctx,bookKey,byId} from './state.js';
import {visibleStory} from './passage.js';
import {node,icon} from './ui.js';
import {extraLooks,faces,illustration} from './collection.js';
import {resources} from './resources.js';
import {downloadLink,fileStyle} from './downloads.js';
import {crest,editions} from './editions.js';

const passage='海上生明月，风从林间来。';
const choices={styles:[['all','全部'],['saved','已下载'],['stars','收藏']],fonts:[['all','全部'],['local','本地'],['stars','收藏']]};
function action(name,label,cls='',caption=label,glyph=''){
    const b=node('button',cls);b.type='button';b.dataset.jt=name;
    b.setAttribute('aria-label',label);b.title=label;
    if(glyph)b.innerHTML=icon(glyph,16);
    if(caption)b.append(document.createTextNode(caption));return b;
}
function toggle(b,value){b.setAttribute('aria-pressed',String(value));return b}
const sizeOf=size=>size>=1048576?(size/1048576).toFixed(1)+' MB':Math.ceil(size/1024)+' KB';
const byStyle=id=>extraLooks.find(l=>l.id===id);
const faceKey=f=>f.local?'file.'+f.id:f.id;

export function createLibrary({panel,page,fonts,prefs,appearance,downloads,theme,themeReset,notify,update,ask,listen}){
    const content=panel.querySelector('.jt2-content');
    const favoriteKey=prefs.scope+'.stars33';
    const saved=read(favoriteKey);
    const stars=new Set(Array.isArray(saved)?saved.filter(v=>typeof v==='string').slice(0,160):[]);
    // An image-only accept list can force the gallery on Android.
    // Allow the system document picker for original files saved in Downloads.
    const upload=node('input');upload.hidden=true;upload.type='file';
    upload.accept='.zip,application/zip,application/x-zip-compressed,.webp,image/webp'+(/Android/i.test(navigator.userAgent)?',application/octet-stream':'');
    let section='',filter='all',box=null,signature='',job=null,preview=null,sequence=0,origin='';
    let viewing=null;
    const localFaces=()=>fonts.list().map(item=>({...item,local:true,kind:sizeOf(item.size),family:'"JiangtingStudyLocal",var(--jt-serif)'}));
    function cancel(){
        downloads.cancel();job=null;
    }
    function stopPreview(){
        sequence++;
        if(preview)document.fonts.delete(preview);
        preview=null;
    }
    function clear(){
        if(viewing)leaveView(false);
        cancel();stopPreview();section=signature=origin='';filter='all';box=null;upload.remove();
    }
    async function whileRemoving(name,run){
        if(!box||section!==name||page()!==name||box.hasAttribute('aria-busy'))return;
        const owner=box;
        owner.setAttribute('aria-busy','true');
        for(const el of owner.querySelectorAll('button'))el.disabled=true;
        try{await run()}
        finally{
            owner.removeAttribute('aria-busy');
            for(const el of owner.querySelectorAll('button'))el.disabled=false;
        }
    }
    function star(id,title){
        const selected=stars.has(id);
        const b=toggle(action('lib-star',(selected?'取消收藏':'收藏')+title,'jt33-star','','star'),selected);
        b.dataset.item=id;return b;
    }
    function tools(){
        const row=node('div','jt33-library-head'),tabs=node('div','jt33-filters');
        for(const [id,title] of choices[section]){
            const b=toggle(action('lib-filter',title),id===filter);b.dataset.item=id;tabs.append(b);
        }
        row.append(tabs,section==='styles'?action('lib-offline','安装单套风格包或旧版原画','jt2-link','离线安装','load'):
            action('import-font','导入本地字体','jt2-link','导入字体','load'));
        return row;
    }
    function poster(item,active){
        const id=item.id,installed=downloads.available(id),pending=job?.id===id;
        const current=installed&&id===active&&appearance.get().scheme===id;
        const card=node('article','jt33-poster');
        const caption=pending?'取消下载':current?'使用中':installed?'使用':'下载并使用';
        const b=toggle(action(pending?'lib-cancel':'lib-style',caption+' · '+item.title,'jt33-pick',''),current);
        b.dataset.item=id;
        const cover=action('lib-view','预览'+item.title+'的阅读界面','jt33-cover','');
        cover.dataset.item=id;
        const img=node('img');img.draggable=false;img.alt='';img.src=illustration(item);
        img.loading='lazy';img.decoding='async';
        const title=node('span','jt33-caption');
        const mark=node('i','jt33-emblem');mark.style.setProperty('--emblem',crest(id));
        const name=node('strong');name.append(mark,item.title);
        title.append(name,node('small','',item.verse));
        const line=node('span','jt33-install');
        if(pending){
            line.append(node('span','jt33-progress-text',job.progress),node('small','','取消'));
        }else line.append(node('span','',caption));
        if(!installed&&!pending)line.append(node('small','',sizeOf(resources[id][0])));
        else if(current)line.insertAdjacentHTML('beforeend',icon('check',15));
        cover.append(img,title);b.append(line);card.append(cover,b,star(id,item.title));
        if(!pending&&downloads.canUpdate(id)){
            const up=action('lib-update','更新'+item.title+'的美化','jt33-refresh','更新美化');
            up.dataset.item=id;card.append(up);
        }
        if(installed&&filter==='saved'){
            const del=action('lib-delete','移除本机的'+item.title,'jt33-delete','移除','trash');
            del.dataset.item=id;card.append(del);
        }
        return card;
    }
    function specimen(face,active){
        const id=faceKey(face),selected=face.local?(active===id||active==='local'&&face.id===fonts.current):active===face.id;
        const card=node('article','jt33-specimen'),b=toggle(action('lib-face','使用'+face.name,'jt33-type',''),selected);
        b.dataset.item=id;
        const label=node('span','jt33-typename');
        label.append(node('strong','',face.name),node('small','',face.kind||'常用'));
        b.append(label);
        const sample=node('span','jt33-example',passage);
        if(!face.local||face.id===fonts.current)sample.style.fontFamily=face.packed?face.family.replace('Xingxie-','XingxieDemo-'):face.family;
        else if(fonts.isLoaded(id))sample.style.fontFamily=localFamily(id,true);
        else sample.textContent='点此使用，或先预览';
        b.append(sample);card.append(b,star(id,face.name));
        if(face.local){
            const row=node('div','jt33-fileops');
            if(face.id!==fonts.current){
                const view=action('lib-preview','预览'+face.name,'jt2-link','预览');
                view.dataset.item=face.id;row.append(view);
            }
            const del=action('lib-remove','移除'+face.name,'jt2-link','移除','trash');
            del.dataset.item=face.id;row.append(del);card.append(row);
        }
        return card;
    }
    // Covers show the two real readers without applying a temporary theme.
    function enterView(id){
        if(job||viewing||section!=='styles'||!box)return;
        const ids=[...box.querySelectorAll('[data-jt=lib-view]')].map(el=>el.dataset.item);
        if(!ids.includes(id)||!byStyle(id))return;
        const heading=panel.querySelector('#jt2-title'),back=heading.querySelector('button');
        const label=heading.lastChild;
        viewing={ids,id,start:id,scroll:content.scrollTop,back,heading:label,oldText:label.textContent,label:back?.getAttribute('aria-label'),
            title:back?.title,device:appearance.get().narrow?'phone':'desktop'};
        label.textContent='风格预览';
        if(back){back.setAttribute('aria-label','返回风格列表');back.title='返回风格列表'}
        box.dataset.view='';render();
        back?.focus({preventScroll:true});
    }
    function leaveView(restore=true){
        if(!viewing)return false;
        const {back,label,title,start,scroll,heading,oldText}=viewing;
        viewing=null;heading.textContent=oldText;
        if(back){back.title=title||'';if(label)back.setAttribute('aria-label',label);else back.removeAttribute('aria-label')}
        if(box)delete box.dataset.view;
        if(restore&&box){
            render();
            content.scrollTop=scroll;
            box.querySelector('[data-jt=lib-view][data-item="'+start+'"]')?.focus({preventScroll:true});
        }
        return true;
    }
    function showEdition(selected){
        const {id,device,ids}=viewing;
        const item=byStyle(id),saved=downloads.available(id),current=saved&&id===selected&&appearance.get().scheme===id;
        const hero=node('div','jt33-vol'),art=node('img'),title=node('div','jt33-vol-title');
        art.alt='';art.draggable=false;art.src=illustration(item);
        title.setAttribute('aria-live','polite');
        title.append(node('strong','',item.title+' · '+item.verse),node('small','',editions[id].detail));
        hero.append(art);
        if(ids.length>1)hero.append(action('lib-prev','上一套风格','jt33-turn','','left'));
        hero.append(title);
        if(ids.length>1)hero.append(action('lib-next','下一套风格','jt33-turn','','right'));
        const tools=node('div','jt33-device'),modes=node('div','jt33-filters');
        for(const [value,label] of [['phone','手机'],['desktop','电脑']]){
            const b=toggle(action('lib-device','预览'+label+'界面','',label),device===value);
            b.dataset.item=value;modes.append(b);
        }
        const upgrade=downloads.canUpdate(id);
        const caption=upgrade?'更新美化':current?'使用中':saved?'使用':'下载并使用';
        const choose=action(upgrade?'lib-update':'lib-style',caption+' · '+item.title,'jt2-filled',caption);choose.dataset.item=id;
        if(current&&!upgrade)choose.disabled=true;
        tools.append(modes);
        if(!saved||upgrade)tools.append(node('small','',sizeOf(resources[id][0])));
        tools.append(choose);
        const img=node('img','jt33-shot');img.draggable=false;
        img.alt=item.title+' · '+(device==='phone'?'手机':'电脑')+'阅读面板实景';
        img.addEventListener('error',()=>{
            if(img.isConnected)img.replaceWith(node('small','jt2-blank','当前预览图无法打开，请检查书房文件是否完整。'));
        },{once:true});
        img.src=new URL('art/'+id+'-'+device+'.webp',import.meta.url).href;
        const options=prefs.get(),active=appearance.get().press;
        const mode=options.printLayouts?.[id]?.mode||(active===id?'mine':'house');
        if(viewing.sample&&viewing.session!==bookKey(prefs.scope,ctx()))viewing.sample=null;
        const preview=typePage(id,mode,options,device==='phone',!!fonts.name,viewing.sample);
        const sample=toggle(action('lib-sample','用当前剧情试读，内容仅在本机临时显示','jt2-link',
            viewing.sample?'换回样文':'用当前剧情试读','reading'),!!viewing.sample);
        if(viewing.sample){sample.title='换回样文';sample.setAttribute('aria-label',sample.title)}
        sample.classList.add('jt34-sample');
        if(appearance.get().fit||options.prose==='card')box.replaceChildren(hero,tools,img);
        else box.replaceChildren(hero,tools,selector(id,mode),sample,preview,img);
        content.scrollTop=0;
    }
    function chooseType(id,mode){
        if(!viewing||viewing.id!==id||appearance.get().fit||job)return;
        prefs.choosePrint(id,mode);
        if(appearance.get().press===id)update();
        const proof=box.querySelector('.jp-proof');
        if(proof)proof.replaceWith(typePage(id,mode,prefs.get(),viewing.device==='phone',!!fonts.name,viewing.sample));
    }
    function render(){
        if(!box||page()!==section)return;
        const local=localFaces(),layout=appearance.get(),selected=layout.borrowed?'':layout.paper;
        const p=layout.press?layout.type:prefs.get();
        const token=[section,filter,viewing?.id,viewing?.device,downloads.revision,job?.id,selected,layout.scheme,p.font,fonts.current,local.map(faceKey),...stars].join('|');
        if(token===signature)return;
        signature=token;stopPreview();
        if(viewing){showEdition(selected);return}
        const styles=section==='styles';
        const list=node('div',styles?'jt33-posters':'jt33-faces');
        const hint=node('small','jt2-help jt33-library-note');
        box.replaceChildren(tools(),hint,list);
        if(styles){
            hint.textContent=filter==='saved'?'仅保存在这台设备。移除后可随时重新下载。':'点封面预览。只下载选中的一套，保存在当前浏览器。';
            for(const item of extraLooks){
                if(filter==='stars'&&!stars.has(item.id)||filter==='saved'&&!downloads.available(item.id))continue;
                list.append(poster(item,selected));
            }
        }else{
            hint.textContent=filter==='local'?'文件仅保存在当前浏览器，可先预览再切换。':'轻点字样用于正文。设备字体缺失或缺字时自动回退。';
            const deck=filter==='local'?local:[...faces.filter(f=>f.kind),...local];
            for(const face of deck){
                if(filter==='stars'&&!stars.has(faceKey(face)))continue;
                list.append(specimen(face,p.font));
            }
        }
        if(!list.children.length)list.append(node('div','jt2-blank',filter==='stars'?'点星标，把喜欢的放在这里。':styles?'还没有下载风格。':'可导入 TTF、OTF、WOFF、WOFF2 或字体合集。'));
    }
    function open(name){
        if(!choices[name])return;
        section=name;origin=prefs.target();
        box=node('section','jt33-library');
        if(name==='styles')content.append(box,upload);
        else content.append(box);
        render();
    }
    function clearSample(){
        if(viewing?.sample){viewing.sample=null;showEdition(appearance.get().paper)}
    }
    function controls(){
        if(!section)return;
        if(origin!==prefs.target()){
            cancel();origin=prefs.target();
        }
        render();
    }
    function apply(id){
        theme(id);notify('已使用「'+look(id).title+'」');render();
    }
    async function install(item,file,upgrade=false){
        if(!item||section!=='styles'||!box)return;
        cancel();
        const id=item.id,mine=job={id,target:prefs.target(),progress:file?'校验中':'下载中'};
        render();
        try{
            const done=await downloads.install(id,file,value=>{
                if(job!==mine||value===mine.progress)return;
                mine.progress=value;
                const label=box?.querySelector('.jt33-progress-text');
                if(label)label.textContent=value;
            });
            if(!done||job!==mine||page()!=='styles'||mine.target!==prefs.target())return;
            job=null;
            if(upgrade){
                update();notify('「'+item.title+'」美化已更新。');render();
            }else apply(id);
        }catch(e){
            if(job!==mine||section!=='styles')return;
            job=null;render();
            const hint=box.querySelector('.jt33-library-note');hint.setAttribute('role','status');
            hint.textContent=e.message||'无法保存风格。';
            hint.scrollIntoView({block:'nearest',behavior:'instant'});
            if(!file&&downloadLink(id)){
                const a=node('a','','另存 '+item.title+' 风格包');a.href=downloadLink(id);
                a.target='_blank';a.rel='noopener noreferrer';hint.append(' ',a);
            }
        }finally{if(job===mine){job=null;render()}}
    }
    listen(upload,'change',()=>{
        const f=upload.files[0];upload.value='';
        if(!f||page()!=='styles')return;
        const item=fileStyle(f.size);
        if(!item){notify('请选择单套风格 ZIP，无需解压。也兼容原版 WebP。');return}
        void install(item,f);
    });
    async function showFace(b,id){
        stopPreview();
        const token=sequence;
        try{
            const face=await fonts.preview(id);
            if(!face||token!==sequence||!b.isConnected)return;
            const prev=box.querySelector('[data-preview]');
            if(prev){prev.style.fontFamily='';prev.textContent='点此使用，或先预览';delete prev.dataset.preview}
            preview=face;document.fonts.add(face);
            const sample=b.closest('article').querySelector('.jt33-example');
            sample.dataset.preview='';sample.textContent=passage;
            sample.style.fontFamily='"JiangtingStudyPreview",var(--jt-serif)';
        }catch{if(token===sequence)notify('字体预览失败，原字体未变。')}
    }
    function remove(item){
        ask('从本机移除「'+item.title+'」？正在使用时将恢复默认风格。',()=>void whileRemoving('styles',async()=>{
            cancel();const target=prefs.target();
            try{
                await downloads.remove(item.id);
                if(!box||section!=='styles'||target!==prefs.target())return;
                const p=prefs.get(),patch={};
                for(const [k,v] of Object.entries({tint:'native',paper:'match',art:'match',light:'day',dark:'night'})){
                    if(p[k]===item.id)patch[k]=v;
                }
                if(Object.keys(patch).length){
                    if(p.tint===item.id||p.paper===item.id)themeReset();
                    prefs.patch(patch);update();
                }
                notify('已从本机移除风格。');render();
            }catch{notify('移除失败，风格仍在本机。')}
        }));
    }
    function perform(b){
        const k=b.dataset.jt,id=b.dataset.item;
        if(viewing&&b===viewing.back)return leaveView();
        if(!section||!k.startsWith('lib-'))return false;
        if(box?.hasAttribute('aria-busy'))return true;
        if(viewing&&k==='lib-sample'){
            viewing.session=bookKey(prefs.scope,ctx());
            if(viewing.sample)viewing.sample=null;
            else{
                viewing.sample=viewing.session&&visibleStory(byId('chat'));
                if(!viewing.sample){notify('这页没有可试读的普通正文，已保留样文。');return true}
            }
            showEdition(appearance.get().paper);
            box.querySelector('[data-jt=lib-sample]')?.focus({preventScroll:true});
            return true;
        }
        if(k==='lib-view'){
            if(job)notify('请先完成或取消当前下载。');
            else enterView(id);
        }
        if(viewing&&['lib-prev','lib-next','lib-device'].includes(k)){
            const {ids}=viewing;
            if(k==='lib-device'){
                if(id!=='phone'&&id!=='desktop')return true;
                viewing.device=id;
            }else viewing.id=ids[(ids.indexOf(viewing.id)+(k==='lib-next'?1:-1)+ids.length)%ids.length];
            render();
            box.querySelector(k==='lib-device'?'[data-jt=lib-device][aria-pressed=true]':'[data-jt="'+k+'"]')?.focus({preventScroll:true});
        }
        if(k==='lib-offline')upload.click();
        if(k==='lib-filter'){filter=id;render();content.scrollTop=0}
        if(k==='lib-star'){
            if(stars.has(id))stars.delete(id);else stars.add(id);
            if(!write(favoriteKey,[...stars]))notify('收藏只在本次打开时生效。');
            render();
        }
        if(k==='lib-cancel'){cancel();render()}
        if((k==='lib-style'||k==='lib-update')&&byStyle(id)){
            if(viewing){
                leaveView();
                box.querySelector('[data-jt=lib-style][data-item="'+id+'"]')?.scrollIntoView({block:'nearest',behavior:'instant'});
            }
            cancel();
            if(k==='lib-update'&&downloads.canUpdate(id))void install(byStyle(id),null,true);
            else if(downloads.available(id))apply(id);
            else void install(byStyle(id));
        }
        if(k==='lib-delete'&&byStyle(id))remove(byStyle(id));
        if(k==='lib-face'){
            if(id.startsWith('file.'))void fonts.pick(id.slice(5));
            else if(faces.some(f=>f.id===id)){prefs.adjust(appearance.get().press,{font:id});update()}
        }
        if(k==='lib-preview')void showFace(b,id);
        if(k==='lib-remove'){
            const face=fonts.list().find(f=>f.id===id);
            if(face)ask('移除本机字体「'+face.name+'」？',()=>void whileRemoving('fonts',()=>fonts.remove(id)));
        }
        return true;
    }
    return {clearSample,chooseType,open,perform,controls,clear,leaveView};
}
