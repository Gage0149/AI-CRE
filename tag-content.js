// Shared data format for published TAG entries and the management panel.
(function (root) {
  'use strict';
  const trim = v => String(v ?? '').trim();
  const line = v => trim(v).replace(/[\r\n|]+/g, ' ').trim();
  const norm = v => line(v).toLowerCase().replace(/[_\s]+/g,' ');
  const typeOf = r => ['tag','phrase','character','preset'].includes(r?.type) ? r.type : 'tag';
  const rowsOf = payload => Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : [];
  function pairs(value) {
    const values = Array.isArray(value) ? value : String(value || '').split(/\r?\n|;/);
    const seen = new Set(), out = [];
    for (const v of values) {
      const i = typeof v === 'string' ? v.indexOf('|') : -1;
      const en = line(typeof v === 'string' ? i < 0 ? v : v.slice(0,i) : v?.en);
      const zh = line(typeof v === 'string' ? i < 0 ? '' : v.slice(i+1) : v?.zh);
      if (!en || seen.has(norm(en))) continue;
      seen.add(norm(en)); out.push({en,zh});
    }
    return out;
  }
  const pairText = values => pairs(values).map(v=>v.en+(v.zh?'|'+v.zh:'')).join('\n');
  const pairString = values => pairs(values).map(v=>v.en+'|'+v.zh).join('\n');
  const categoryId = name => 'site_' + Array.from(name).map(c=>c.codePointAt(0).toString(16)).join('_');
  function merge(payload, rawCats, chars, presets) {
    const cats = rawCats.map(c=>({...c}));
    const adult = new Set();
    for (const c of cats) if (/^nsfw_/.test(c.id)) pairs(c.tags).forEach(t=>adult.add(norm(t.en)));
    const records = rowsOf(payload).filter(r=>r && typeof r==='object');
    // A marked published tag stays restricted even if another record is not marked.
    for (const r of records) if (['tag','phrase'].includes(typeOf(r)) && r.adult === true) adult.add(norm(r.en));
    const claimed = new Set(), groupKeys = new Set();
    for (const r of records) {
      const type = typeOf(r), en = line(r.en), zh = line(r.zh), restricted = r.adult === true;
      if (type === 'character' || type === 'preset') {
        if (!trim(r.id) || !trim(r.name) || (type === 'character' && !en)) continue;
        const key = 'site-' + type + ':' + trim(r.id);
        if (groupKeys.has(key)) continue;
        groupKeys.add(key);
        if (type === 'character') chars.push({key,game:line(r.game)||'自定义',name:line(r.name),tag:en,charZh:zh||line(r.name),autoPairs:pairs(r.tags),adult:restricted});
        else if (pairs(r.tags).length) presets.push({key,name:line(r.name),desc:trim(r.description),tagPairs:pairs(r.tags),adult:restricted});
        continue;
      }
      if (!en || claimed.has(norm(en))) continue;
      claimed.add(norm(en));
      let name = line(r.category) || '绘影精选';
      let isAdult = restricted || name.startsWith('成人·') || adult.has(norm(en)) || cats.some(c=>c.name===name && /^nsfw_/.test(c.id));
      if (isAdult && !name.startsWith('成人·')) name = '成人·'+name;
      let cat = cats.find(c=>c.name===name && /^nsfw_/.test(c.id)===isAdult);
      if (!cat) { cat={id:(isAdult?'nsfw_':'')+categoryId(name),name,icon:isAdult?'🔞':'✦',tags:''}; cats.push(cat); }
      // Published rows choose the destination category and translation. Keep unique English tags.
      for (const c of cats) c.tags=String(c.tags||'').split('\n').filter(t=>norm(t.split('|')[0])!==norm(en)).join('\n');
      cat.tags += (cat.tags?'\n':'')+en+'|'+zh;
    }
    return cats;
  }
  root.TagContent={trim,line,norm,typeOf,rowsOf,pairs,pairText,pairString,merge};
})(typeof window!=='undefined'?window:globalThis);
