'use strict';
(()=>{
 const $=id=>document.getElementById(id),base=new URL('.',document.currentScript.src);
 const defaultCover=new URL('assets/tag-no-preview.webp',base).href;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const str=v=>String(v??'').trim();
 const safe=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
 let items=[],pending=null,loaded=false,error='',category='',onlyFav=false,selected=[],fav=new Set(),detailId=null,detailOpener=null;
 try{const saved=JSON.parse(localStorage.getItem('ai-cre-tag-favorites')||'[]');if(Array.isArray(saved))fav=new Set(saved);}catch{}
 const visible=r=>!r.adult||document.body.classList.contains('adult');
 const text=(r,lang)=>str(lang==='en'?r.en||r.zh:r.zh||r.en);
 const button=(label,fn)=>{const b=make('button','',label);b.type='button';b.onclick=fn;return b;};
 async function copy(value){
  if(!value)return;
  const status=$('tagDetailDialog').open?$('tagDetailFeedback'):$('tagFeedback');
  try{await navigator.clipboard.writeText(value);status.textContent='已复制到剪贴板';}catch{status.textContent='复制失败，请手动选择文本。';}
 }
 const typeLabel=r=>r.type==='phrase'?'短句 / 指令':'关键词';
 const activeDetail=()=>items.find(r=>r.id===detailId&&visible(r));
 function updateDetailActions(){
  const r=activeDetail();if(!r)return;
  const star=$('tagDetailFavorite'),add=$('tagDetailAdd');
  star.textContent=fav.has(r.id)?'♥ 已收藏':'♡ 收藏';
  star.setAttribute('aria-pressed',String(fav.has(r.id)));
  add.textContent=selected.includes(r.id)?'已加入组合 ✓':'＋ 加入组合';add.disabled=selected.includes(r.id);
 }
 function toggleFavorite(r){if(!visible(r))return;if(fav.has(r.id))fav.delete(r.id);else fav.add(r.id);try{localStorage.setItem('ai-cre-tag-favorites',JSON.stringify([...fav]));}catch{}render();}
 function addToComposer(r){if(visible(r)&&!selected.includes(r.id)){selected.push(r.id);render();}}
 function openDetail(r,opener){
  if(!visible(r))return;
  detailId=r.id;detailOpener=opener;
  $('tagDetailMeta').textContent=(r.category||'未分类')+' · '+typeLabel(r);
  $('tagDetailTitle').textContent=typeLabel(r)+'详情';
  for(const [key,value] of [['Zh',r.zh],['En',r.en],['Desc',r.description],['Keywords',Array.isArray(r.keywords)?r.keywords.join('、'):'']]){
   $('tagDetail'+key).textContent=str(value);$('tagDetail'+key+'Wrap').hidden=!str(value);
  }
  const url=safe(r.image),img=$('tagDetailImage'),media=$('tagDetailMedia'),original=$('tagDetailOriginal'),originalLink=$('tagDetailOriginalLink'),note=$('tagDetailImageError');
  img.onload=null;img.onerror=null;img.removeAttribute('src');img.hidden=true;
  media.hidden=false;$('tagDetailLayout').classList.remove('text-only');
  originalLink.hidden=!url;
  if(url){original.href=url;originalLink.href=url;}
  else{original.removeAttribute('href');originalLink.removeAttribute('href');}
  function showDefault(failed=false){
   img.onload=()=>{img.hidden=false;};
   img.onerror=()=>{img.hidden=true;};
   img.alt='无预览图';
   note.textContent=failed?'参考图暂时无法加载，显示默认封面；可尝试打开原图。':'暂无参考图，显示默认封面。';note.hidden=false;
   img.src=defaultCover;
   if(img.complete&&img.naturalWidth)img.hidden=false;
  }
  if(url){
   note.hidden=true;img.alt=str(r.zh||r.en);
   img.onload=()=>{img.hidden=false;note.hidden=true;};
   img.onerror=()=>showDefault(true);
   img.src=url;
   if(img.complete&&img.naturalWidth)img.hidden=false;
  }else showDefault();
  const source=safe(r.source),link=$('tagDetailSource');link.hidden=!source;if(source)link.href=source;else link.removeAttribute('href');
  $('tagDetailFeedback').textContent='';updateDetailActions();
  const dialog=$('tagDetailDialog');if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;$('tagDetailClose').focus({preventScroll:true});
 }
 function syncDetail(){if(!$('tagDetailDialog').open)return;if(!activeDetail()||location.hash.slice(1).split('/')[0]!=='tags')$('tagDetailDialog').close();else updateDetailActions();}
 $('tagDetailClose').onclick=()=>$('tagDetailDialog').close();
 $('tagDetailDialog').addEventListener('click',e=>{if(e.target===$('tagDetailDialog')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close();}});
 $('tagDetailDialog').addEventListener('close',()=>{const id=detailId;detailId=null;const img=$('tagDetailImage');img.onload=null;img.onerror=null;img.removeAttribute('src');if(detailOpener?.isConnected)detailOpener.focus({preventScroll:true});else if(document.body.dataset.view==='tags'){const next=[...$('tagCards').querySelectorAll('.tag-card-open')].find(el=>el.dataset.tagId===id);(next||$('tagSearch')).focus({preventScroll:true});}detailOpener=null;});
 $('tagDetailCopyZh').onclick=()=>copy(activeDetail()?.zh);
 $('tagDetailCopyEn').onclick=()=>copy(activeDetail()?.en);
 $('tagDetailFavorite').onclick=()=>{const r=activeDetail();if(r)toggleFavorite(r);};
 $('tagDetailAdd').onclick=()=>{const r=activeDetail();if(r)addToComposer(r);};
 window.addEventListener('hashchange',syncDetail);window.addEventListener('popstate',syncDetail);
 function composer(){
  selected=selected.filter(id=>items.some(r=>r.id===id&&visible(r)));
  const rows=selected.map(id=>items.find(r=>r.id===id)),lang=$('tagLanguage').value,box=$('tagSelected');box.replaceChildren();
  rows.forEach((r,i)=>{const b=button(text(r,lang)+' ×',()=>{selected.splice(i,1);composer();render();});b.title='移除此词条';box.append(b);});
  $('tagOutput').value=rows.map(r=>text(r,lang)).filter(Boolean).join(lang==='zh'?'，':', ');
  $('tagCopyAll').disabled=!rows.length;$('tagClear').disabled=!rows.length;
 }
 function render(){
  if(!loaded){$('tagCount').textContent=error||'正在读取词库…';return;}
  const allowed=items.filter(visible),cats=[...new Set(allowed.map(r=>str(r.category)||'未分类'))];
  if(category&&!cats.includes(category))category='';
  const nav=$('tagCategories');nav.replaceChildren();
  for(const c of ['',...cats]){const b=button(c||'全部',()=>{category=c;render();});b.classList.toggle('active',c===category);b.setAttribute('aria-pressed',String(c===category));nav.append(b);}
  const q=str($('tagSearch').value).toLowerCase(),type=$('tagType').value;
  const rows=allowed.filter(r=>(!category||(str(r.category)||'未分类')===category)&&(!type||r.type===type)&&(!onlyFav||fav.has(r.id))&&(!q||[r.zh,r.en,r.category,r.description,r.type,...(Array.isArray(r.keywords)?r.keywords:[])].join(' ').toLowerCase().includes(q)));
  $('tagCount').textContent=rows.length+' 条词条 · 共 '+allowed.length+' 条';
  const box=$('tagCards');box.replaceChildren();
  if(!rows.length)box.append(make('p','tag-desc','暂无匹配词条，可切换分类或在后台新增。'));
  for(const r of rows){
   const card=make('article','tag-card');
   const open=button('',()=>openDetail(r,open));open.className='tag-card-open';open.dataset.tagId=r.id;open.setAttribute('aria-label','查看完整词条：'+str(r.zh||r.en));open.setAttribute('aria-haspopup','dialog');
   const media=make('span','tag-card-media'),placeholder=make('span','tag-card-placeholder');
   placeholder.setAttribute('aria-hidden','true');media.append(placeholder);
   const url=safe(r.image);
   if(url){
    const im=make('img');im.alt='';im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';
    // Keep the lazy image in layout; reveal it once loaded, rather than hiding it from lazy-loading.
    im.onload=()=>{im.classList.add('is-loaded');placeholder.hidden=true;};
    im.onerror=()=>{im.hidden=true;placeholder.hidden=false;};
    media.append(im);im.src=url;
    if(im.complete&&im.naturalWidth)im.onload();
   }
   const label=make('span','tag-card-category',(r.category||'未分类')+' · '+typeLabel(r));
   const body=make('span','tag-card-text');
   // Always use exactly one Chinese row and one English row, even for long phrases.
   const zh=make('span','tag-card-primary',str(r.zh)||'—'),en=make('span','tag-card-secondary',str(r.en)||'—');
   zh.lang='zh-CN';en.lang='en';zh.classList.toggle('tag-language-missing',!str(r.zh));en.classList.toggle('tag-language-missing',!str(r.en));body.append(zh,en);
   open.append(media,make('span','tag-card-shade'),label,body);
   const star=button(fav.has(r.id)?'♥':'♡',()=>{toggleFavorite(r);const next=[...box.querySelectorAll('.tag-card-favorite')].find(b=>b.dataset.tagId===r.id);(next||$('tagFavorites')).focus({preventScroll:true});});
   star.className='tag-card-favorite';star.dataset.tagId=r.id;star.setAttribute('aria-label',fav.has(r.id)?'取消收藏':'收藏词条');star.setAttribute('aria-pressed',String(fav.has(r.id)));star.title=fav.has(r.id)?'取消收藏':'收藏词条';
   card.append(open,star);
   box.append(card);
  }composer();syncDetail();
 }
 async function load(){
  if(pending)return pending;
  if(loaded)render();else $('tagCount').textContent='正在读取词库…';
  pending=fetch(new URL('content/tags.json',base),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{if(!Array.isArray(data))throw Error('词库格式不正确');items=data.filter(r=>r&&typeof r.id==='string'&&(str(r.zh)||str(r.en)));loaded=true;error='';render();}).catch(e=>{error='词库读取失败：'+e.message;$('tagCount').textContent=error;}).finally(()=>{pending=null;});
  return pending;
 }
 $('tagSearch').oninput=render;$('tagType').onchange=render;$('tagFavorites').onclick=()=>{onlyFav=!onlyFav;$('tagFavorites').setAttribute('aria-pressed',String(onlyFav));render();};
 $('tagLanguage').onchange=composer;$('tagCopyAll').onclick=()=>copy($('tagOutput').value);$('tagClear').onclick=()=>{selected=[];composer();render();};
 window.TAG_LIBRARY={load,render,search:value=>{$('tagSearch').value=value;render();}};
})();
