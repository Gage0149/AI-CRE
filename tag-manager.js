'use strict';
(function(root){
 const trim=v=>String(v??'').trim(),path='content/tags.json';
 const safe=v=>{if(!trim(v))return true;try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
 const key=r=>[r.category,r.type,r.zh,r.en].map(v=>trim(v).toLowerCase().replace(/\s+/g,' ')).join('\u001f');
 function bulkRows(input,category,type,adult){
  return String(input).split(/\r?\n/).map(trim).filter(Boolean).map(line=>{
   const [a,...rest]=line.split('\t'),b=rest.join('\t');
   return {category,type,zh:rest.length?trim(a):/[\u3400-\u9fff]/.test(a)?a:'',en:rest.length?trim(b):/[\u3400-\u9fff]/.test(a)?'':a,adult};
  });
 }
 function mount(api){
  const $=id=>document.getElementById(id),form=$('tagManageForm');
  let source=null,id=null,dirty=false,loading=false;
  const fields={category:'tagEditCategory',type:'tagEditType',zh:'tagEditZh',en:'tagEditEn',description:'tagEditDesc',image:'tagEditImage',source:'tagEditSource'};
  function preview(){const img=$('tagEditPreview'),v=trim($('tagEditImage').value);img.hidden=true;img.removeAttribute('src');if(v&&safe(v)){img.onload=()=>{img.hidden=false;};img.onerror=()=>{img.hidden=true;};img.src=v;}}
  function fill(r={}){
   id=r.id||null;for(const [k,v] of Object.entries(fields))$(v).value=r[k]||(k==='type'?'tag':'');
   $('tagEditKeywords').value=Array.isArray(r.keywords)?r.keywords.join(', '):'';$('tagEditAdult').checked=r.adult===true;
   $('tagEditTitle').textContent=id?'编辑词条':'新增词条';$('tagDelete').disabled=!id;dirty=false;preview();
  }
  function guard(){return !dirty||confirm('当前 Tag 词条有未保存修改，是否放弃？');}
  function draw(){
   const list=$('tagManageList');list.replaceChildren();const all=source?.items||[],q=trim($('tagManageSearch').value).toLowerCase(),rows=all.filter(r=>[r.zh,r.en,r.category,r.description].join(' ').toLowerCase().includes(q));
   const cat=$('tagCategoryOptions');cat.replaceChildren();for(const c of new Set(all.map(r=>r.category).filter(Boolean))){const o=document.createElement('option');o.value=c;cat.append(o);}
   rows.slice(0,200).forEach(r=>{const b=document.createElement('button');b.type='button';b.className='item-choice'+(r.id===id?' on':'');const a=document.createElement('span'),s=document.createElement('small');a.textContent=r.zh||r.en;s.textContent=(r.category||'未分类')+' · '+(r.type==='phrase'?'短句':'关键词');b.append(a,s);b.onclick=()=>{if(guard()){fill(r);draw();}};list.append(b);});
   if(!rows.length)list.textContent='没有匹配词条';$('tagManageCount').textContent='匹配 '+rows.length+' 条 / 共 '+all.length+' 条（最多显示前 200 条）';
  }
  async function refresh(){if(loading)return;loading=true;try{source=await api.load();draw();}catch(e){api.toast(e.message);}finally{loading=false;}}
  function uid(){let n='tag-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);while(source.items.some(r=>r.id===n))n+='x';return n;}
  function ready(){if(!source||loading){api.toast('请先完成词库读取');return false;}return true;}
  form.oninput=()=>{dirty=true;};$('tagEditImage').onchange=preview;
  $('tagNew').onclick=()=>{if(guard()){fill();draw();$('tagEditZh').focus();}};
  $('tagManageSearch').oninput=draw;
  form.onsubmit=event=>{
   event.preventDefault();if(!ready())return;
   const r={};for(const [k,v] of Object.entries(fields))r[k]=trim($(v).value);
   if(!r.zh&&!r.en)return api.toast('至少填写一种语言的内容');
   if(!safe(r.image)||!safe(r.source))return api.toast('图片和来源必须为 HTTP(S) 地址');
   r.category=r.category||'未分类';r.keywords=[...new Set($('tagEditKeywords').value.split(/[,，]/).map(trim).filter(Boolean))];r.adult=$('tagEditAdult').checked;
   if(source.items.some(x=>x.id!==id&&key(x)===key(r)))return api.toast('相同词条已存在');
   const index=source.items.findIndex(x=>x.id===id);r.id=index<0?uid():id;if(index<0)source.items.push(r);else source.items[index]=r;
   api.changed();fill(r);draw();api.toast('词条已保存，请导出发布');
  };
  $('tagDelete').onclick=()=>{if(!ready()||!id)return;if(!confirm('删除当前词条？提交 JSON 后线上才会删除。'))return;const i=source.items.findIndex(r=>r.id===id);if(i>=0){source.items.splice(i,1);api.changed();}fill();draw();};
  $('tagBulkAdd').onclick=()=>{if(!ready())return;const rows=bulkRows($('tagBulk').value,trim($('tagEditCategory').value)||'未分类',$('tagEditType').value,$('tagEditAdult').checked),seen=new Set(source.items.map(key));let n=0,skip=0;for(const r of rows){if(!r.zh&&!r.en)continue;if(seen.has(key(r))){skip++;continue;}seen.add(key(r));r.id=uid();source.items.push(r);n++;}if(n)api.changed();$('tagBulk').value='';draw();api.toast('已添加 '+n+' 条，跳过重复 '+skip+' 条');};
  $('tagPublish').onclick=()=>{if(dirty||trim($('tagBulk').value)){api.toast('请先保存词条或处理批量输入');return;}api.export();};
  return {refresh,hasPending:()=>dirty||!!trim($('tagBulk').value),reset:()=>{source=null;fill();$('tagBulk').value='';$('tagManageSearch').value='';draw();}};
 }
 root.TagManager={mount,bulkRows,key};
})(typeof window!=='undefined'?window:globalThis);
