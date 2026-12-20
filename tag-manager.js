'use strict';
(function(root){
 const model=root.TagContent;
 const {trim,line,norm,typeOf,pairs,pairText}=model;
 const labels={tag:'标签',phrase:'短句',character:'角色',preset:'预设'};
 const key=r=>typeOf(r)==='preset'?'preset:'+norm(r.name):typeOf(r)==='character'?'character:'+norm(r.en):'tag:'+norm(r.en);
 function bulkRows(input,category,type,adult){
  if(!['tag','phrase'].includes(type))return [];
  return String(input).split(/\r?\n/).map(trim).filter(Boolean).map(row=>{
    let en='',zh='';
    if(row.includes('\t')){const [a,...b]=row.split('\t');zh=line(a);en=line(b.join(' '));}
    else if(row.includes('|')){const i=row.indexOf('|');en=line(row.slice(0,i));zh=line(row.slice(i+1));}
    else {en=/[\u3400-\u9fff]/.test(row)?'':line(row);}
    return {category:line(category)||'绘影精选',type,en,zh,adult};
  });
 }
 function mount(api){
  const $=id=>document.getElementById(id), form=$('tagManageForm');
  let source=null,id=null,dirty=false,loading=false;
  const fields={category:'tagEditCategory',name:'tagEditName',game:'tagEditGame',zh:'tagEditZh',en:'tagEditEn',description:'tagEditDesc'};
  function updateFields(){
   const type=$('tagEditType').value, group=type==='character'||type==='preset';
   const visible={category:!group,name:group,game:type==='character',en:type!=='preset',zh:type!=='preset',tags:group,description:type!=='character'};
   for(const field of form.querySelectorAll('[data-tag-field]'))field.hidden=!visible[field.dataset.tagField];
   $('tagEnLabel').textContent=type==='character'?'角色英文提示词':'英文提示词';
   $('tagZhLabel').textContent=type==='character'?'角色中文释义（可选）':'中文释义（可选）';
   $('tagPairsLabel').textContent=type==='character'?'角色外观标签（可选）':'预设包含的标签';
   $('tagDescLabel').textContent=type==='preset'?'预设说明（可选）':'备注（可选，不在前台标签中显示）';
   $('tagBulkPanel').hidden=group;
  }
  function fill(r={}){
   id=r.id||null;$('tagEditType').value=typeOf(r);
   for(const [k,v] of Object.entries(fields))$(v).value=r[k]||'';
   $('tagEditPairs').value=pairText(r.tags);
   $('tagEditAdult').checked=r.adult===true;
   $('tagEditTitle').textContent=id?'编辑 '+labels[typeOf(r)]:'新增 TAG 内容';
   $('tagDelete').disabled=!id;dirty=false;updateFields();
  }
  function guard(){return !dirty||confirm('当前记录有未保存修改，是否放弃？');}
  function draw(){
   const list=$('tagManageList');list.replaceChildren();
   const all=source?.items||[],q=trim($('tagManageSearch').value).toLowerCase(),type=$('tagManageFilter').value;
   const rows=all.filter(r=>r&&(type==='all'||typeOf(r)===type)&&[r.name,r.zh,r.en,r.category,r.game,r.description,pairText(r.tags)].join(' ').toLowerCase().includes(q));
   const cat=$('tagCategoryOptions');cat.replaceChildren();
   const categories=new Set(['绘影精选','背景 / 描边',...(root.PG_TAGS||[]).map(c=>c.name),...all.map(r=>r.category).filter(Boolean)]);
   for(const c of categories){const o=document.createElement('option');o.value=c;cat.append(o);}
   rows.slice(0,300).forEach(r=>{
    const b=document.createElement('button');b.type='button';b.className='item-choice'+(r.id===id?' on':'');
    const a=document.createElement('span'),s=document.createElement('small');a.textContent=r.name||r.zh||r.en;
    s.textContent=[labels[typeOf(r)],r.category||r.game,r.en,r.adult?'R18':''].filter(Boolean).join(' · ');
    b.append(a,s);b.onclick=()=>{if(guard()){fill(r);draw();}};list.append(b);
   });
   if(!rows.length)list.textContent='没有匹配记录';
   $('tagManageCount').textContent='匹配 '+rows.length+' 条 / 共 '+all.length+' 条'+(rows.length>300?'（显示前 300 条，请搜索缩小范围）':'');
  }
  async function refresh(){if(loading)return;loading=true;try{source=await api.load();draw();}catch(e){api.toast(e.message);}finally{loading=false;}}
  function uid(){let n='tag-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);while(source.items.some(r=>r.id===n))n+='x';return n;}
  function ready(){if(!source||loading){api.toast('请先完成数据读取');return false;}return true;}
  form.oninput=()=>{dirty=true;};$('tagEditType').onchange=()=>{dirty=true;updateFields();};
  $('tagNew').onclick=()=>{if(guard()){const type=$('tagManageFilter').value;fill({type:type==='all'?$('tagEditType').value:type});draw();$('tagEditType').focus();}};
  $('tagManageSearch').oninput=draw;$('tagManageFilter').onchange=draw;
  form.onsubmit=event=>{
   event.preventDefault();if(!ready())return;
   const type=$('tagEditType').value, index=source.items.findIndex(x=>x.id===id);
   // Keep historical metadata on existing rows for backward compatibility until explicitly changed.
   const previous=index<0?{}:source.items[index];
   const r=typeOf(previous)===type?{...previous}:{id:previous.id};
   r.type=type;r.adult=$('tagEditAdult').checked;
   if(type==='tag'||type==='phrase'){
    r.category=line($('tagEditCategory').value)||'绘影精选';
    r.en=line($('tagEditEn').value);r.zh=line($('tagEditZh').value);r.description=trim($('tagEditDesc').value);
    if(!r.en)return api.toast('英文提示词不能为空');
    if((root.PG_TAGS||[]).some(c=>c.name===r.category&&/^nsfw_/.test(c.id)))r.adult=true;
   }else{
    r.name=line($('tagEditName').value);r.tags=pairs($('tagEditPairs').value);
    if(!r.name)return api.toast('请填写名称');
    if(type==='character'){
     r.game=line($('tagEditGame').value)||'自定义';r.en=line($('tagEditEn').value);r.zh=line($('tagEditZh').value)||r.name;
     if(!r.en)return api.toast('请填写角色英文提示词');
    }else{
     r.description=trim($('tagEditDesc').value);
     if(!r.tags.length)return api.toast('请至少填写一个预设标签');
    }
   }
   if(source.items.some(x=>x.id!==id&&key(x)===key(r)))return api.toast('相同类型的英文提示词或预设名称已存在');
   r.id=index<0?uid():id;if(index<0)source.items.push(r);else source.items[index]=r;
   api.changed();fill(r);draw();api.toast('记录已保存，请导出发布');
  };
  $('tagDelete').onclick=()=>{if(!ready()||!id)return;if(!confirm('删除当前记录？提交 JSON 后线上才会删除。'))return;const i=source.items.findIndex(r=>r.id===id);if(i>=0){source.items.splice(i,1);api.changed();}fill();draw();};
  $('tagBulkAdd').onclick=()=>{
   if(!ready())return;
   const type=$('tagEditType').value,cat=line($('tagEditCategory').value)||'绘影精选';
   if(!['tag','phrase'].includes(type))return api.toast('批量添加仅用于标签和短句');
   const adult=$('tagEditAdult').checked||(root.PG_TAGS||[]).some(c=>c.name===cat&&/^nsfw_/.test(c.id));
   const rows=bulkRows($('tagBulk').value,cat,type,adult),seen=new Set(source.items.map(key));let n=0,skip=0,invalid=0;const rejected=[];
   const originals=String($('tagBulk').value).split(/\r?\n/).map(trim).filter(Boolean);
   rows.forEach((r,i)=>{if(!r.en){invalid++;rejected.push(originals[i]);return;}if(seen.has(key(r))){skip++;return;}seen.add(key(r));r.id=uid();source.items.push(r);n++;});
   if(n)api.changed();$('tagBulk').value=rejected.join('\n');draw();api.toast('已添加 '+n+' 条，重复 '+skip+' 条，缺少英文 '+invalid+' 条');
  };
  $('tagPublish').onclick=()=>{if(dirty||trim($('tagBulk').value)){api.toast('请先保存记录或处理批量输入');return;}api.export();};
  return {refresh,isBusy:()=>loading,hasPending:()=>dirty||!!trim($('tagBulk').value),reset:()=>{source=null;fill();$('tagBulk').value='';$('tagManageSearch').value='';$('tagManageFilter').value='all';draw();}};
 }
 root.TagManager={mount,bulkRows,key};
})(typeof window!=='undefined'?window:globalThis);
