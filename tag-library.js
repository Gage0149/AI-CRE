'use strict';
(()=>{
 const $=id=>document.getElementById(id),base=new URL('.',document.currentScript.src);
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const str=v=>String(v??'').trim();
 const safe=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
 let items=[],pending=null,loaded=false,error='',category='',onlyFav=false,selected=[],fav=new Set();
 try{const saved=JSON.parse(localStorage.getItem('ai-cre-tag-favorites')||'[]');if(Array.isArray(saved))fav=new Set(saved);}catch{}
 const visible=r=>!r.adult||document.body.classList.contains('adult');
 const text=(r,lang)=>str(lang==='en'?r.en||r.zh:r.zh||r.en);
 const button=(label,fn)=>{const b=make('button','',label);b.type='button';b.onclick=fn;return b;};
 async function copy(value){if(!value)return;try{await navigator.clipboard.writeText(value);$('tagFeedback').textContent='已复制到剪贴板';}catch{$('tagFeedback').textContent='复制失败，请手动选择文本。';}}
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
   const card=make('article','tag-card'),head=make('div','tag-card-head');
   head.append(make('span','',(r.category||'未分类')+' · '+(r.type==='phrase'?'短句':'关键词')));
   const star=button(fav.has(r.id)?'♥':'♡',()=>{if(fav.has(r.id))fav.delete(r.id);else fav.add(r.id);try{localStorage.setItem('ai-cre-tag-favorites',JSON.stringify([...fav]));}catch{}render();});star.setAttribute('aria-label',fav.has(r.id)?'取消收藏':'收藏词条');star.setAttribute('aria-pressed',String(fav.has(r.id)));head.append(star);card.append(head);
   if(safe(r.image)){const a=make('a');a.href=safe(r.image);a.target='_blank';a.rel='noopener noreferrer';const im=make('img');im.src=a.href;im.alt=r.zh||r.en;im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>a.remove();a.append(im);card.append(a);}
   card.append(make('h3','',r.zh||r.en));
   if(r.en&&r.zh)card.append(make('p','tag-en',r.en));
   if(r.description)card.append(make('p','tag-desc',r.description));
   const actions=make('div','tag-actions');
   if(r.zh)actions.append(button('复制中文',()=>copy(r.zh)));if(r.en)actions.append(button('复制英文',()=>copy(r.en)));
   const add=button(selected.includes(r.id)?'已加入 ✓':'＋ 加入组合',()=>{if(!selected.includes(r.id))selected.push(r.id);composer();render();});add.disabled=selected.includes(r.id);actions.append(add);card.append(actions);
   if(safe(r.source)){const a=make('a','tag-source','查看来源 ↗');a.href=safe(r.source);a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
   box.append(card);
  }composer();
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
