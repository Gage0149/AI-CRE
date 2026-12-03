'use strict';
/* Eagle CSV import: only reviewed public content is exported. */
(function(root){
 const trim=v=>String(v??'').trim();
 function usableUrl(v){try{const u=new URL(trim(v));return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!/(^|\.)(x\.com|twitter\.com|instagram\.com|pinterest\.com|facebook\.com|tiktok\.com|chatgpt\.com|gemini\.google\.com)$/i.test(u.hostname);}catch{return false;}}
 function direct(v){if(!usableUrl(v))return false;const u=new URL(trim(v));return /\.(png|jpe?g|webp|gif|avif|bmp|svg|ico|tiff?)$/i.test(u.pathname)||u.hostname==='img.wyfing.top';}
 function parseCSV(input){
  const s=String(input??'').replace(/^\uFEFF/,'');let rows=[],row=[],field='',quoted=false,closed=false;
  function endField(){row.push(field);field='';closed=false;}
  function endRow(){endField();if(row.some(x=>trim(x)))rows.push(row);row=[];}
  for(let i=0;i<s.length;i++){const ch=s[i];
   if(quoted){if(ch==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;}
   else if(ch===',')endField();
   else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&s[i+1]==='\n')i++;endRow();}
   else if(ch==='"'){if(field||closed)throw Error('CSV 引号格式异常');quoted=true;}
   else if(closed){if(ch!==' '&&ch!=='\t')throw Error('CSV 引号后的字符无效');}
   else field+=ch;
  }
  if(quoted)throw Error('CSV 存在未闭合引号');if(field||row.length||closed)endRow();
  if(!rows.length)throw Error('CSV 没有数据');
  const headers=rows.shift().map(v=>trim(v).toLowerCase());
  if(new Set(headers).size!==headers.length)throw Error('CSV 存在重复表头');
  if(!headers.includes('id')||!headers.includes('name'))throw Error('缺少 Eagle CSV 的 ID 或 Name 表头');
  return rows.map((r,i)=>{if(r.length!==headers.length)throw Error('第 '+(i+2)+' 条 CSV 记录列数不一致');return Object.fromEntries(headers.map((k,j)=>[k,r[j]]));});
 }
 const tagsOf=v=>[...new Set(trim(v).split(/[,，;；\r\n|]+/).map(trim).filter(Boolean))];
 const isLong=v=>trim(v).length>=30||(trim(v).match(/[\u3400-\u9fff]/g)||[]).length>=12;
 function adapt(rows){
  const items=[],seen=new Set();let skipped=0,duplicates=0;
  rows.forEach((r,i)=>{
   const id=trim(r.id),ext=trim(r.extension);
   if(ext&&!/^(png|jpe?g|webp|gif|avif|bmp|svg|ico|tiff?)$/i.test(ext)){skipped++;return;}
   if(!/^[a-z0-9_-]+$/i.test(id))throw Error('第 '+(i+2)+' 条记录缺少有效 Eagle ID');
   const key=id.toLowerCase();if(seen.has(key)){duplicates++;return;}seen.add(key);
   const name=trim(r.name),a=trim(r.annotation),rawTags=trim(r.tags),tags=tagsOf(rawTags),explicit=rawTags.match(/^(?:中文提示词|英文提示词|提示词|prompt)\s*[:：]\s*([\s\S]+)$/i),long=tags.find(isLong);
   const p=a||(explicit?explicit[1]:'')||(isLong(name)?name:'')||long||'';
   let zh='',en='';
   const sections=[...p.matchAll(/(?:^|\n)\s*(?:【(中文提示词|英文提示词)】|(中文提示词|英文提示词|Prompt\s*(?:ZH|EN))\s*[:：])\s*/gi)];
   if(sections.length)sections.forEach((m,i)=>{const v=trim(p.slice(m.index+m[0].length,sections[i+1]?.index??p.length));if(/中文|ZH/i.test(m[1]||m[2]))zh=v;else en=v;});
   else if(/[\u3400-\u9fff]/.test(p))zh=p;else en=p;
   const source=trim(r.url);
   items.push({eagleId:id,id:'eagle-'+key,name:name||id,title:name||id,image:direct(source)?source:'',sourcePage:!!source&&!direct(source),zh,en,tags:(!a&&explicit?[]:tags.filter(t=>t!==p)).join(', '),origin:a?'Annotation':explicit?'提示词标签':p===name&&p?'Name':p?'长标签':'未识别',folder:trim(r.folders),dimensions:[trim(r.width),trim(r.height)].filter(Boolean).join(' × '),category:'',adult:tags.some(v=>/^(r18|18\+|nsfw|成人向)$/i.test(v)),independent:false,description:'',selected:true});
  });return {items,skipped,duplicates};
 }
 function applyLinks(items,input){
  const selected=items.filter(x=>x.selected),lines=String(input).split(/\r?\n/).map(trim).filter(Boolean),out=[];
  if(!lines.length||!selected.length)throw Error('请选中条目并粘贴图床直链');
  if(lines.some(x=>x.includes('\t'))){
   if(!lines.every(x=>x.includes('\t')))throw Error('不能混用纯链接和 ID 模式');
   const map=new Map(selected.map(x=>[x.eagleId.toLowerCase(),x])),used=new Set();
   for(const line of lines){const [id,...rest]=line.split('\t'),key=trim(id).toLowerCase(),url=trim(rest.join('\t'));if(!map.has(key)||used.has(key)||!usableUrl(url))throw Error('ID 未选中、重复或链接无效：'+id);used.add(key);out.push([map.get(key),url]);}
  }else{if(lines.length!==selected.length)throw Error('链接数 '+lines.length+' 与选中记录数 '+selected.length+' 不一致');lines.forEach((url,i)=>{if(!usableUrl(url))throw Error('第 '+(i+1)+' 个链接无效');out.push([selected[i],url]);});}
  return out;
 }
 function imageKey(v){try{const u=new URL(trim(v));u.hash='';return u.href;}catch{return trim(v);}}
 function plan(items,existing,allowed){
  const ids=new Set(existing.map(x=>trim(x?.id).toLowerCase())),urls=new Set(),added=[],skipped=[],errors=[];
  existing.forEach(x=>[x?.image,x?.thumbnail,...(Array.isArray(x?.additional_images)?x.additional_images:[])].filter(Boolean).forEach(v=>urls.add(imageKey(v))));
  for(const r of items.filter(x=>x.selected)){
   if(!usableUrl(r.image)){errors.push(r.eagleId+'：缺少有效图床直链');continue;}
   if(r.category&&!allowed.includes(r.category)){errors.push(r.eagleId+'：分类未登记');continue;}
   const id=r.id.toLowerCase(),url=imageKey(r.image);
   if(ids.has(id)||urls.has(url)){skipped.push(r.eagleId);continue;}
   const data={id:r.id,title:trim(r.title)||r.eagleId,image:trim(r.image),prompt_zh:trim(r.zh),prompt_en:trim(r.en),tags:tagsOf(r.tags),adult:!!r.adult};
   if(r.category)data.subcategory=r.category;if(trim(r.description))data.description=trim(r.description);if(r.independent)data.collection_mode='independent';
   added.push(data);ids.add(id);urls.add(url);
  }return {added,skipped,errors};
 }
 function mount(api){
  const $=id=>document.getElementById(id),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  let items=[],page=0,busy=false,version=0,dirty=false;
  const perPage=16,target=()=>$('eagleTarget').value,cats=()=>api.categories(target()),selected=()=>items.filter(r=>r.selected);
  function options(el,value){el.replaceChildren(new Option('不设置分类',''));cats().forEach(n=>el.add(new Option(n,n)));if(value&&!cats().includes(value))el.add(new Option(value+'（未登记）',value));el.value=value||'';}
  function summary(){
   const sel=selected(),ready=sel.filter(r=>usableUrl(r.image)).length,missing=sel.filter(r=>!trim(r.zh)&&!trim(r.en)).length;
   $('eagleSummary').textContent=items.length?items.length+' 条 · 选中 '+sel.length+' · 有直链 '+ready+' · 缺提示词 '+missing:'尚未导入 CSV';
   $('eagleImport').disabled=busy||!sel.length||ready!==sel.length;$('eaglePrev').disabled=page===0;$('eagleNext').disabled=(page+1)*perPage>=items.length;
   $('eaglePage').textContent=items.length?'第 '+(page+1)+' / '+Math.ceil(items.length/perPage)+' 页':'';
  }
  function render(){
   const box=$('eagleRows');box.replaceChildren();if(!items.length)box.append(make('p','muted small','请先选择 CSV'));
   items.slice(page*perPage,(page+1)*perPage).forEach((r,i)=>{
    const card=make('article','eagle-row'),top=make('div','eagle-row-top'),checkLabel=make('label','eagle-check'),check=make('input');check.type='checkbox';check.checked=r.selected;check.onchange=()=>{r.selected=check.checked;dirty=true;summary();};checkLabel.append(check,make('strong','','#'+(page*perPage+i+1)+' · '+r.eagleId+(r.completed?' · 已处理':'')));top.append(checkLabel,make('span','muted small',r.dimensions));
    const body=make('div','eagle-row-body'),media=make('a','eagle-preview'),img=make('img'),hint=make('span','muted small','待填图床直链');media.target='_blank';media.rel='noopener noreferrer';img.alt='图片预览';img.loading='lazy';img.referrerPolicy='no-referrer';media.append(img,hint);
    function preview(){img.hidden=true;hint.hidden=false;media.removeAttribute('href');img.removeAttribute('src');if(!usableUrl(r.image)){hint.textContent='待填写有效图床直链';return;}hint.textContent='加载预览…';media.href=trim(r.image);img.onload=()=>{img.hidden=false;hint.hidden=true;};img.onerror=()=>{img.hidden=true;hint.hidden=false;hint.textContent='预览失败，点击检查直链';};img.src=trim(r.image);}
    const fields=make('div','edit-form eagle-fields');
    function field(parent,label,key,multi=false){const wrap=make('label','',label),el=make(multi?'textarea':'input');if(multi)el.rows=3;else el.type='text';el.value=r[key]||'';el.oninput=()=>{r[key]=el.value;dirty=true;summary();};if(key==='image')el.onchange=preview;wrap.append(el);parent.append(wrap);}
    field(fields,'图床图片直链','image');field(fields,'标题','title');fields.append(make('p','field-hint','原名称：'+r.name+(r.folder?' · 文件夹：'+r.folder:'')+' · 提示词来源：'+r.origin+(r.sourcePage?' · 原 URL 未识别为图片直链':'')));
    const details=make('details','eagle-details');details.open=true;details.append(make('summary','','提示词、标签与分类'));const detail=make('div','edit-form');
    field(detail,'中文提示词','zh',true);field(detail,'英文提示词','en',true);field(detail,'标签（逗号分隔）','tags');field(detail,'介绍（选填）','description',true);
    const cl=make('label','','二级分类'),cat=make('select');options(cat,r.category);cat.onchange=()=>{r.category=cat.value;dirty=true;};cl.append(cat);detail.append(cl);
    for(const [label,key] of [['R18 成人向','adult'],['独立展示，不自动归组','independent']]){const lab=make('label','eagle-check'),cb=make('input');cb.type='checkbox';cb.checked=r[key];cb.onchange=()=>{r[key]=cb.checked;dirty=true;};lab.append(cb,document.createTextNode(label));detail.append(lab);}
    details.append(detail);fields.append(details);body.append(media,fields);card.append(top,body);box.append(card);preview();
   });summary();
  }
  function match(r){const values=[...trim(r.folder).split(/[,，;；|\r\n/\\>]+/).map(trim),...tagsOf(r.tags)],matches=cats().filter(n=>values.includes(n));return matches.length===1?matches[0]:'';}
  function refresh(){const value=$('eagleCategory').value;options($('eagleCategory'),cats().includes(value)?value:'');render();}
  function discard(){if(dirty&&items.length&&!confirm('清空当前 CSV 预览？已追加的后台记录不会删除。'))return;reset();}
  function reset(){version++;items=[];page=0;dirty=false;$('eagleFile').value='';$('eagleLinks').value='';$('eagleFileStatus').textContent='请选择 Eagle CSV';$('eagleResult').textContent='';render();}
  $('eagleFile').onchange=async()=>{const file=$('eagleFile').files[0];if(!file)return;if(dirty&&items.length&&!confirm('用新 CSV 替换当前预览？')){$('eagleFile').value='';return;}const v=++version;try{const data=adapt(parseCSV(await file.text()));if(v!==version)return;items=data.items;items.forEach(r=>r.category=match(r));page=0;dirty=!!items.length;$('eagleFileStatus').textContent=file.name+' · '+items.length+' 条图片，跳过非图片 '+data.skipped+' 条，重复 ID '+data.duplicates+' 条';$('eagleLinks').value='';$('eagleResult').textContent='';render();}catch(e){if(v===version){$('eagleFileStatus').textContent=e.message;$('eagleFile').value='';api.toast(e.message);}}};
  $('eagleTarget').onchange=()=>{items.forEach(r=>{if(!cats().includes(r.category))r.category='';});dirty=!!items.length;refresh();};
  function change(fn){fn();dirty=!!items.length;render();}
  $('eagleApplyCategory').onclick=()=>change(()=>selected().forEach(r=>r.category=$('eagleCategory').value));
  $('eagleAutoCategory').onclick=()=>change(()=>selected().forEach(r=>{const c=match(r);if(c)r.category=c;}));
  $('eagleAdultAll').onclick=()=>change(()=>selected().forEach(r=>r.adult=true));$('eaglePublicAll').onclick=()=>change(()=>selected().forEach(r=>r.adult=false));
  $('eagleSelectAll').onclick=()=>change(()=>items.forEach(r=>r.selected=true));$('eagleSelectNone').onclick=()=>change(()=>items.forEach(r=>r.selected=false));$('eagleSelectReady').onclick=()=>change(()=>items.forEach(r=>r.selected=usableUrl(r.image)));
  $('eaglePrev').onclick=()=>{if(page>0){page--;render();}};$('eagleNext').onclick=()=>{if((page+1)*perPage<items.length){page++;render();}};$('eagleReset').onclick=discard;
  $('eagleApplyLinks').onclick=()=>{try{const assignments=applyLinks(items,$('eagleLinks').value);if(assignments.some(([r,u])=>r.image&&r.image!==u)&&!confirm('会替换已有链接，继续？'))return;assignments.forEach(([r,u])=>r.image=u);$('eagleLinks').value='';dirty=true;render();api.toast('已匹配 '+assignments.length+' 张图片');}catch(e){api.toast(e.message);}};
  $('eagleCopyIds').onclick=()=>api.copy(selected().map(r=>r.eagleId+'\t'+r.name.replace(/[\r\n\t]/g,' ')).join('\n'),'已复制 ID 和名称顺序');
  $('eagleGoExport').onclick=()=>api.export(target());
  $('eagleImport').onclick=async()=>{if(busy||!selected().length)return;busy=true;summary();const panel=$('panel-eagle');panel.inert=true;try{const result=await api.commit(target(),items);if(!result||result.cancelled)return;if(result.errors.length){$('eagleResult').textContent='未导入：'+result.errors.slice(0,8).join('；');return;}const ids=new Set(result.added.map(x=>x.id));items.forEach(r=>{if(ids.has(r.id)||result.skipped.includes(r.eagleId)){r.selected=false;r.completed=true;}});dirty=items.some(r=>!r.completed);$('eagleResult').textContent='已追加 '+result.added.length+' 条，跳过重复 '+result.skipped.length+' 条。请到 05 导出并提交对应完整 JSON。';render();}catch(e){$('eagleResult').textContent=e.message;api.toast(e.message);}finally{panel.inert=false;busy=false;summary();}};
  refresh();return {refresh,hasPending:()=>dirty&&items.length>0,hasRows:()=>items.length>0,isBusy:()=>busy,discard,reset};
 }
 root.EagleCSV={parseCSV,adapt,applyLinks,plan,mount,usableUrl};
})(typeof window!=='undefined'?window:globalThis);
