// Load existing AI-CRE editorial tags without blocking the standalone generator indefinitely.
(async () => {
  try {
    const response = await fetch('../content/tags.json', {cache:'no-store', signal:AbortSignal.timeout(2500)});
    if (response.ok) {
      const payload = await response.json();
      if (window.TagContent) window.PG_TAGS = window.TagContent.merge(
        payload, window.PG_TAGS || [], window.PG_CHARACTERS || (window.PG_CHARACTERS=[]),
        window.PG_PRESETS || (window.PG_PRESETS=[]));
    }
  } catch { /* Built-in data is available offline. */ }

/* ===== js/app.js ===== */
/* Prompt Forge — 动漫提示词生成器 */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* ---------- 翻译记忆（英文 → 中文，本机持久保存） ----------
     存的是词库没覆盖、靠联网翻出来或人工改过的释义。
     优先级：手动 > 自动 > 内置词库，改过的译文不会被再次翻译盖掉。 */
  const TR_KEY = 'pg_tr_mem_v1';
  const TRMEM = new Map();   // norm(en) -> { zh, manual }
  (function loadTrMem() {
    try {
      const d = JSON.parse(localStorage.getItem(TR_KEY) || '{}');
      Object.keys(d || {}).forEach(k => {
        const v = d[k];
        if (!v) return;
        const zh = typeof v === 'string' ? v : (v.zh || '');
        if (!zh) return;
        TRMEM.set(k, { zh: String(zh), manual: !!(v && v.manual) });
      });
    } catch (e) { /* ignore */ }
  })();
  let trSaveTimer = null;
  function trSaveMem() {
    clearTimeout(trSaveTimer);
    trSaveTimer = setTimeout(() => {
      const o = {};
      TRMEM.forEach((v, k) => { o[k] = { zh: v.zh, manual: !!v.manual }; });
      try { localStorage.setItem(TR_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
    }, 260);
  }
  function trGet(en) {
    const k = norm(en);
    if (!k) return '';
    const v = TRMEM.get(k);
    return v ? v.zh : '';
  }
  function trSet(en, zh, manual) {
    const k = norm(en);
    zh = String(zh || '').trim();
    if (!k) return false;
    if (!zh) { TRMEM.delete(k); trSaveMem(); return true; }
    const old = TRMEM.get(k);
    if (old && old.manual && !manual) return false;
    TRMEM.set(k, { zh: zh, manual: !!manual || !!(old && old.manual) });
    trSaveMem();
    return true;
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const LS_KEY = 'pg_forge_v1';

  /* =====================================================================
     1. 数据层
     ===================================================================== */

  function parsePair(s) {
    const i = s.indexOf('|');
    if (i < 0) return { en: s.trim(), zh: '' };
    return { en: s.slice(0, i).trim(), zh: s.slice(i + 1).trim() };
  }

  const CATS = [];
  const SEEN = new Set();

  (window.PG_TAGS || []).forEach(raw => {
    const tags = [];
    String(raw.tags || '').split('\n').forEach(line => {
      line = line.trim();
      if (!line) return;
      const p = parsePair(line);
      if (!p.en) return;
      const k = norm(p.en);
      if (SEEN.has(k)) return;
      SEEN.add(k);
      tags.push({ en: p.en, zh: p.zh });
    });
    if (tags.length) CATS.push({ id: raw.id, name: raw.name, icon: raw.icon || '•', tags });
  });

  /* 背景 / 描边：把主体从场景里隔离出来的标签（danbooru 原词，逐个核过存在） */
  const isolateCategory = {
    id: 'isolate', name: '背景 / 描边', icon: '▢',
    tags: [
      { en: 'white background', zh: '纯白背景' },
      { en: 'simple background', zh: '简单背景（无场景）' },
      { en: 'transparent background', zh: '透明背景' },
      { en: 'gradient background', zh: '渐变背景' },
      { en: 'two-tone background', zh: '双色背景' },
      { en: 'black background', zh: '纯黑背景' },
      { en: 'grey background', zh: '纯灰背景' },
      { en: 'blue background', zh: '纯蓝背景' },
      { en: 'pink background', zh: '纯粉背景' },
      { en: 'red background', zh: '纯红背景' },
      { en: 'yellow background', zh: '纯黄背景' },
      { en: 'purple background', zh: '纯紫背景' },
      { en: 'green background', zh: '纯绿背景' },
      { en: 'brown background', zh: '纯棕背景' },
      { en: 'orange background', zh: '纯橙背景' },
      { en: 'aqua background', zh: '青绿背景' },
      { en: 'dark background', zh: '暗背景' },
      { en: 'blurry background', zh: '虚化背景' },
      { en: 'halftone background', zh: '网点背景' },
      { en: 'patterned background', zh: '图案背景' },
      { en: 'grid background', zh: '网格背景' },
      { en: 'striped background', zh: '条纹背景' },
      { en: 'checkered background', zh: '棋盘格背景' },
      { en: 'abstract background', zh: '抽象背景' },
      { en: 'photo background', zh: '实景照片背景' },
      { en: 'star symbol background', zh: '星形符号背景' },
      { en: 'greyscale with colored background', zh: '灰阶人物+彩色背景' },
      { en: 'outline', zh: '描边（轮廓线）' },
      { en: 'white outline', zh: '白色描边' },
      { en: 'black outline', zh: '黑色描边' },
      { en: 'thick outlines', zh: '粗描边' },
      { en: 'multicolored outline', zh: '多色描边' },
      { en: 'gradient outline', zh: '渐变描边' },
      { en: 'halftone outline', zh: '网点描边' },
      { en: 'border', zh: '边框' },
      { en: 'white border', zh: '白色边框' },
      { en: 'outside border', zh: '外边框' },
      { en: 'black border', zh: '黑色边框' },
      { en: 'inset border', zh: '内凹边框' },
      { en: 'ornate border', zh: '花纹边框' },
      { en: 'round border', zh: '圆角边框' },
      { en: 'borderless panels', zh: '无框分格' },
      { en: 'sticker', zh: '贴纸' },
      { en: 'sticker (medium)', zh: '贴纸（媒介）' }
    ]
  };
  const existingIsolate = CATS.find(c => c.name === isolateCategory.name);
  const remainingIsolate = isolateCategory.tags.filter(t => !SEEN.has(norm(t.en)));
  if (existingIsolate) existingIsolate.tags.push(...remainingIsolate);
  else if (remainingIsolate.length) CATS.push({...isolateCategory,tags:remainingIsolate});

  const CHARS = (window.PG_CHARACTERS || []).map((c, i) => ({
    key: c.key || 'c' + i,
    adult: c.adult === true,
    game: c.game || '',
    name: c.name || '',
    tag: c.tag || '',
    charZh: c.charZh || c.name || '',
    auto: c.autoPairs || String(c.auto || '').split(';').map(s => s.trim()).filter(Boolean).map(parsePair)
  })).filter(c => c.tag);

  const PRESETS = (window.PG_PRESETS || []).map((p, i) => ({
    key: p.key || 'p' + i,
    adult: p.adult === true,
    name: p.name || '预设',
    desc: p.desc || '',
    tags: p.tagPairs || String(p.tags || '').split(';').map(s => s.trim()).filter(Boolean).map(parsePair)
  }));

  /* ---------- 用户自定义：预设与角色（存在 localStorage） ---------- */

  const CUSTOM_KEY = 'pg_custom_v1';

  function readCustom() {
    const empty = { presets: [], presetEdit: {}, presetDel: [], chars: [], charEdit: {}, charDel: [] };
    try {
      const d = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}');
      return {
        presets: Array.isArray(d.presets) ? d.presets : [],
        presetEdit: d.presetEdit && typeof d.presetEdit === 'object' ? d.presetEdit : {},
        presetDel: Array.isArray(d.presetDel) ? d.presetDel : [],
        chars: Array.isArray(d.chars) ? d.chars : [],
        charEdit: d.charEdit && typeof d.charEdit === 'object' ? d.charEdit : {},
        charDel: Array.isArray(d.charDel) ? d.charDel : []
      };
    } catch (e) { return empty; }
  }

  const CUSTOM = readCustom();

  function saveCustom() {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(CUSTOM)); } catch (e) { /* 存储满时忽略 */ }
  }

  /* 一批标签 -> 多行文本（编辑框用） */
  function tagText(list) {
    return list.map(t => (t.zh ? t.en + '|' + t.zh : t.en)).join(String.fromCharCode(10));
  }

  /* 多行文本 -> 标签数组；逗号也当分隔符，省得用户手误 */
  function parseTagText(text) {
    const out = [];
    String(text || '').split(/[\r\n;]+/).forEach(line => {
      line = line.trim();
      if (!line) return;
      out.push(parsePair(line));
    });
    return out.filter(t => t.en);
  }

  function applyCustom() {
    CUSTOM.presetDel.forEach(k => {
      const i = PRESETS.findIndex(x => x.key === k);
      if (i >= 0) PRESETS.splice(i, 1);
    });
    Object.keys(CUSTOM.presetEdit).forEach(k => {
      const item = PRESETS.find(x => x.key === k);
      if (!item) return;
      const e = CUSTOM.presetEdit[k] || {};
      if (e.name) item.name = e.name;
      if (typeof e.desc === 'string') item.desc = e.desc;
      if (e.tags) item.tags = parseTagText(e.tags);
      item.custom = true;
    });
    CUSTOM.presets.forEach(u => {
      if (!u || !u.key || !u.name) return;
      PRESETS.push({
        key: u.key, name: u.name, desc: u.desc || '',
        tags: parseTagText(u.tags || ''), custom: true
      });
    });

    CUSTOM.charDel.forEach(k => {
      const i = CHARS.findIndex(x => x.key === k);
      if (i >= 0) CHARS.splice(i, 1);
    });
    Object.keys(CUSTOM.charEdit).forEach(k => {
      const c = CHARS.find(x => x.key === k);
      if (!c) return;
      const e = CUSTOM.charEdit[k] || {};
      if (e.name) c.name = e.name;
      if (e.tag) c.tag = e.tag;
      if (typeof e.game === 'string' && e.game) c.game = e.game;
      if (e.charZh) c.charZh = e.charZh;
      if (e.auto) c.auto = parseTagText(e.auto);
      c.custom = true;
    });
    CUSTOM.chars.forEach(u => {
      if (!u || !u.key || !u.tag) return;
      CHARS.push({
        key: u.key, game: u.game || '自定义', name: u.name || u.tag, tag: u.tag,
        charZh: u.charZh || u.name || u.tag, auto: parseTagText(u.auto || ''), custom: true
      });
    });
  }

  applyCustom();


  const TOTAL_TAGS = CATS.reduce((n, c) => n + c.tags.length, 0);

  /* R18 permission is owned exclusively by the host site. Hide known adult
     category tags in lists, previews and output without deleting stored selections. */
  const isNsfwCat = id => /^nsfw_/.test(String(id));
  function siteAdultAllowed() {
    try {
      if (parent !== window) return parent.document.body.classList.contains('adult');
      return JSON.parse(localStorage.getItem('adult') || 'false') === true;
    } catch { return false; }
  }

  const adultTagKey = value => norm(String(value || '').replace(/_/g, ' '));
  const adultTagKeys = new Set();
  (window.PG_TAGS || []).filter(c => isNsfwCat(c.id)).forEach(c => {
    String(c.tags || '').split('\n').forEach(row => {
      const tag = parsePair(row.trim());
      if (tag.en) adultTagKeys.add(adultTagKey(tag.en));
    });
  });
  CATS.filter(c => isNsfwCat(c.id)).forEach(c => c.tags.forEach(t => adultTagKeys.add(adultTagKey(t.en))));
  CHARS.filter(c => c.adult).forEach(c => adultTagKeys.add(adultTagKey(c.tag)));
  function knownAdultTag(value) {
    const key = adultTagKey(value);
    return adultTagKeys.has(key) || /^(?:nsfw|explicit|rating[: ]+explicit)$/.test(key);
  }
  function promptVisible(item, allowed = siteAdultAllowed()) {
    return allowed || !knownAdultTag(typeof item === 'string' ? item : item?.en);
  }
  function visiblePrompts(items) {
    if (siteAdultAllowed()) return items;
    return items.filter(item => promptVisible(item, false));
  }
  function catsForView() {
    if (siteAdultAllowed()) return CATS;
    return CATS.filter(c => !isNsfwCat(c.id)).map(c => ({...c, tags: visiblePrompts(c.tags)}));
  }
  function visibleTotal() {
    return catsForView().reduce((n, c) => n + c.tags.length, 0);
  }
  function catsForRandom() {
    return catsForView().filter(c => c.id !== 'negative' && c.tags.length);
  }

  /* ---------- 输出顺序 ----------
     语义顺序：质量风格 → 画师 → 角色 → 人物基础 → 身材 → 头发 → 面部
     → 表情 → 服装 → 配饰 → 姿势 → 道具 → 环境 → 天气 → 光影 → 镜头 → 构图
     同档次内保持勾选先后，保证可预期。 */
  const ORDER_IDS = [
    'style', 'artist', 'base', 'body', 'hair', 'face', 'expression',
    'clothing', 'accessory', 'pose', 'props', 'environment', 'weather',
    'lighting', 'camera', 'composition', 'text'
  ];
  const RANK = new Map();
  ORDER_IDS.forEach((id, i) => {
    const c = CATS.find(x => x.id === id);
    if (!c) return;
    c.tags.forEach(t => RANK.set(norm(t.en), 10 + i * 10));
  });
  // 负面词（质量类禁忌）永远排在最前面
  const NEG_CAT = CATS.find(c => c.id === 'negative');
  if (NEG_CAT) NEG_CAT.tags.forEach(t => { if (!RANK.has(norm(t.en))) RANK.set(norm(t.en), 5); });
  // 角色名本身排画师之后、人物基础之前
  CHARS.forEach(c => { if (!RANK.has(norm(c.tag))) RANK.set(norm(c.tag), 25); });

  // 少数标签的原始分类与直觉不符（例如注视方向在「构图」里），单独挪到面部之后
  [['looking at viewer', 62], ['looking away', 62], ['looking back', 62],
   ['looking down', 62], ['looking up', 62], ['eye contact', 62],
   ['facing viewer', 62], ['looking to the side', 62], ['closed eyes', 62],
   ['pov', 62], ['from behind', 62]
  ].forEach(([en, r]) => { if (RANK.has(norm(en))) RANK.set(norm(en), r); });

  // 文本提示词：AI 补出来的自然语言短句统一排在最后
  const TEXT_RANK = 170;
  const rankOf = it => {
    if (it && typeof it === 'object') {
      if (it.kind === 'text') return TEXT_RANK;
      return RANK.has(it.key) ? RANK.get(it.key) : 999;
    }
    return RANK.has(it) ? RANK.get(it) : 999;
  };

  /* =====================================================================
     2. 状态
     ===================================================================== */

  const state = {
    sel: [],
    neg: [],
    mode: 'pos',
    cat: 'style',
    q: '',
    showZh: true,
    escape: true,
    syntax: 'sd',
    chars: [],
    appliedPresets: [],
    custom: [],
    randomScene: 'portrait',
    randomN: 8,
    autosave: true,
    autoOrder: true,
    online: false,
    forceOnline: false,
    autoTr: false,
    highlight: null
  };

  let stateCharTags = [];

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.sel)) state.sel = d.sel.filter(x => x && x.en).map(fixItem);
      if (Array.isArray(d.neg)) state.neg = d.neg.filter(x => x && x.en).map(fixItem);
      if (Array.isArray(d.custom)) state.custom = d.custom.filter(x => x && x.en).map(x => ({ en: x.en, zh: x.zh || '' }));
      if (d.settings) {
        const s = d.settings;
        if (typeof s.showZh === 'boolean') state.showZh = s.showZh;
        if (typeof s.escape === 'boolean') state.escape = s.escape;
        if (s.syntax) state.syntax = s.syntax;
        if (typeof s.randomN === 'number') state.randomN = clamp(s.randomN, 2, 20);
        if (typeof s.autosave === 'boolean') state.autosave = s.autosave;
        if (typeof s.autoOrder === 'boolean') state.autoOrder = s.autoOrder;
        if (typeof s.online === 'boolean') state.online = s.online;
        if (typeof s.forceOnline === 'boolean') state.forceOnline = s.forceOnline;
        if (typeof s.autoTr === 'boolean') state.autoTr = s.autoTr;
      }
      /* 老存档是单角色 char，新存档是多角色 chars；两种都读 */
      if (Array.isArray(d.chars)) state.chars = d.chars.filter(c => c && c.key);
      else if (d.char && d.char.key) state.chars = [d.char];
      state.appliedPresets = Array.isArray(d.appliedPresets) ? d.appliedPresets : [];
      restoreGroupOwners(d.groupVersion);
    } catch (e) { /* ignore */ }
  }

  function fixItem(x) {
    const it = { key: norm(x.en), en: x.en, zh: x.zh || '', w: typeof x.w === 'number' ? x.w : 1 };
    if (x.kind) it.kind = x.kind;
    if (Array.isArray(x.groupOwners)) { it.groupOwners = x.groupOwners.slice(); it.groupOnly = x.groupOnly === true; }
    return it;
  }

  let saveTimer = null;
  function save() {
    if (!state.autosave) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          sel: state.sel, neg: state.neg, custom: state.custom, chars: state.chars, appliedPresets: state.appliedPresets, groupVersion: 1,
          settings: {
            showZh: state.showZh, escape: state.escape, syntax: state.syntax,
            randomN: state.randomN, autosave: state.autosave, autoOrder: state.autoOrder,
            online: state.online, forceOnline: state.forceOnline,
            autoTr: state.autoTr
          }
        }));
      } catch (e) { /* 存储已满时忽略 */ }
    }, 250);
  }

  /* =====================================================================
     3. 提示词索引 / 中英词典
     ===================================================================== */

  const INDEX = new Map();      // en(lower) -> {en, zh}
  const DICT = new Map();       // zh -> en
  const REV = new Map();        // en(lower) -> zh

  function idxAdd(en, zh) {
    const k = norm(en);
    if (!k) return;
    if (!INDEX.has(k)) INDEX.set(k, { en, zh: zh || '' });
    else if (!INDEX.get(k).zh && zh) INDEX.get(k).zh = zh;
    if (zh && !REV.has(k)) REV.set(k, zh);
  }

  CATS.forEach(c => c.tags.forEach(t => idxAdd(t.en, t.zh)));
  CHARS.forEach(c => {
    idxAdd(c.tag, c.charZh);
    c.auto.forEach(a => idxAdd(a.en, a.zh));
  });
  PRESETS.forEach(p => p.tags.forEach(t => idxAdd(t.en, t.zh)));

  function zhLookup(en) {
    const k = norm(en);
    const t = TRMEM.get(k);
    if (t && t.zh) return t.zh;
    if (REV.has(k)) return REV.get(k);
    if (INDEX.has(k)) return INDEX.get(k).zh;
    return '';
  }

  const PARTICLES = /^[的了着地得之吧呢啊呀哦和与及在是有个]+$/;

  function dictAdd(zh, en) {
    zh = String(zh || '').trim();
    en = String(en || '').trim();
    if (!zh || !en) return;
    if (zh.length > 16) return;
    if (!DICT.has(zh)) DICT.set(zh, en.toLowerCase());
  }

  function splitZh(zh) {
    return String(zh).split(/[、/；;，,()（）]/).map(s => s.trim()).filter(Boolean);
  }

  CATS.forEach(c => c.tags.forEach(t => {
    if (!t.zh) return;
    dictAdd(t.zh, t.en);
    splitZh(t.zh).forEach(z => dictAdd(z, t.en));
  }));
  CHARS.forEach(c => {
    dictAdd(c.name, c.tag);
    dictAdd(c.name + '（' + c.game + '）', c.tag);
    dictAdd(c.name + '(' + c.game + ')', c.tag);
  });
  /* 这两个词库是「中文|english」顺序，和标签的「english|中文」相反 */
  function zhPair(line) {
    const i = line.indexOf('|');
    if (i < 0) return null;
    return { zh: line.slice(0, i).trim(), en: line.slice(i + 1).trim() };
  }

  (window.PG_EXTRA_ZH || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    const p = zhPair(l); if (p) dictAdd(p.zh, p.en);
  });
  (window.PG_ZH_SYNONYM || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    const p = zhPair(l); if (p) dictAdd(p.zh, p.en);
  });
  state.custom.forEach(t => dictAdd(t.zh, t.en));

  let DICT_KEYS = [...DICT.keys()].sort((a, b) => b.length - a.length);
  function rebuildDictKeys() { DICT_KEYS = [...DICT.keys()].sort((a, b) => b.length - a.length); }

  const MAX_KEY = 12;

  /* =====================================================================
     4. 渲染
     ===================================================================== */

  const el = {
    catNav: $('#catNav'),
    catTitle: $('#catTitle'),
    grid: $('#tagGrid'),
    empty: $('#emptyState'),
    resultCount: $('#resultCount'),
    libStat: $('#libStat'),
    selList: $('#selectedList'),
    output: $('#output'),
    outStat: $('#outStat'),
    warn: $('#warn'),
    charChip: $('#charChip'),
    search: $('#search')
  };

  function currentList() { return state.mode === 'pos' ? state.sel : state.neg; }
  function otherList() { return state.mode === 'pos' ? state.neg : state.sel; }

  function selectedSet() {
    return new Set(currentList().map(i => i.key));
  }

  function renderNav() {
    const cs = selectedSet();
    let html = `<button class="cat-item ${state.cat === 'all' ? 'active' : ''}" data-cat="all">
      <span class="ico">▦</span><span class="nm">全部</span><span class="ct">${visibleTotal()}</span></button>`;
    html += '<div class="cat-sep"></div>';
    catsForView().forEach(c => {
      const on = c.tags.filter(t => cs.has(norm(t.en))).length;
      html += `<button class="cat-item ${state.cat === c.id ? 'active' : ''}" data-cat="${c.id}">
        <span class="ico">${c.icon}</span><span class="nm">${esc(c.name)}</span>
        <span class="ct">${on ? on + '/' : ''}${c.tags.length}</span></button>`;
    });
    html += '<div class="cat-sep"></div>';
    html += `<button class="cat-item ${state.cat === 'custom' ? 'active' : ''}" data-cat="custom">
      <span class="ico">⭐</span><span class="nm">自定义</span><span class="ct">${visiblePrompts(state.custom).length}</span></button>`;
    el.catNav.innerHTML = html;
  }

  function chipHTML(t, opts = {}) {
    const k = norm(t.en);
    const on = opts.forceOn || currentSelectedSetHas(k);
    const hit = state.highlight && state.highlight.has(k);
    const zh = state.showZh ? trSpan(t.en, t.zh) : '';
    const del = opts.custom ? '<span class="x" data-del="1" title="删除该自定义标签">×</span>' : '';
    const attr = opts.char ? `data-char="${esc(t.key)}"` : `data-en="${esc(t.en)}"`;
    const extra = opts.char ? ' char-chip-btn' : '';
    return `<button class="chip${on ? ' on' : ''}${hit ? ' hit' : ''}${extra}" aria-pressed="${on}" ${attr} title="${esc(t.en)}">${esc(t.en)}${zh}${del}</button>`;
  }

  let _selCache = { key: '', set: new Set() };
  function currentSelectedSetHas(k) {
    const list = currentList();
    const tag = state.mode + ':' + list.length + ':' + (list[list.length - 1] ? list[list.length - 1].key : '');
    if (_selCache.key !== tag) {
      _selCache = { key: tag, set: new Set(list.map(i => i.key)) };
    }
    return _selCache.set.has(k);
  }

  function matchingChars(q) {
    const s = norm(q);
    if (!s) return [];
    return CHARS.filter(c => promptVisible(c.tag) && (
      norm(c.name).includes(s) || norm(c.game).includes(s) || norm(c.tag).includes(s) ||
      norm(c.charZh).includes(s) || String(c.name).includes(q))
    ).slice(0, 24);
  }

  function renderGrid() {
    _selCache.key = '';
    const q = state.q.trim();
    const lower = norm(q);
    let html = '';
    let count = 0;

    if (q) {
      const chars = matchingChars(q);
      if (chars.length) {
        html += `<div class="group-title"><b>角色</b><span>点击套用角色及其服装</span></div>`;
        chars.forEach(c => {
          html += `<button class="chip char-hit" data-char="${esc(c.key)}" title="${esc(c.tag)}">🧝 ${esc(c.name)}<span class="zh">(${esc(c.game)})</span></button>`;
          count++;
        });
      }
      const hits = [];
      catsForView().forEach(c => c.tags.forEach(t => {
        if (norm(t.en).includes(lower) || String(t.zh).includes(q)) hits.push({ t, cat: c.name });
      }));
      visiblePrompts(state.custom).forEach(t => {
        if (norm(t.en).includes(lower) || String(t.zh).includes(q)) hits.push({ t, cat: '自定义' });
      });
      if (hits.length) {
        html += `<div class="group-title"><b>提示词</b><span>${hits.length} 个结果</span></div>`;
        hits.forEach(h => { html += chipHTML(h.t); count++; });
      }
    } else if (state.cat === 'custom') {
      html += `<div class="group-title"><b>自定义</b><span>点 × 可删除</span></div>`;
      if (!state.custom.length) {
        html = '';
      } else {
        visiblePrompts(state.custom).forEach(t => { html += chipHTML(t, { custom: true }); count++; });
      }
    } else if (state.cat === 'all') {
      catsForView().forEach(c => {
        html += `<div class="group-title"><b>${c.icon} ${esc(c.name)}</b><span>${c.tags.length}</span></div>`;
        c.tags.forEach(t => { html += chipHTML(t); count++; });
      });
      if (state.custom.length) {
        html += `<div class="group-title"><b>⭐ 自定义</b><span>${state.custom.length}</span></div>`;
        visiblePrompts(state.custom).forEach(t => { html += chipHTML(t, { custom: true }); count++; });
      }
    } else {
      const c = catsForView().find(x => x.id === state.cat);
      if (c) {
        c.tags.forEach(t => { html += chipHTML(t); count++; });
      }
    }

    el.grid.innerHTML = html;
    el.grid.scrollTop = 0;
    el.empty.hidden = count > 0;
    if (count === 0 && q && promptVisible(q)) {
      el.empty.innerHTML = '没有匹配的提示词<br>' +
        '<button class="chip" id="btnCollect">＋ 把「' + esc(q) + '」收进自定义</button>';
    } else if (count === 0) {
      el.empty.textContent = '没有匹配的提示词';
    }
    el.resultCount.textContent = count + ' 项';
    const title = state.q.trim() ? `搜索：${state.q.trim()}` :
      state.cat === 'custom' ? '自定义' :
        state.cat === 'all' ? '全部' :
          (CATS.find(c => c.id === state.cat) || {}).name || '';
    el.catTitle.textContent = title;

    autoTrScan();
  }

  function fmtW(w) { return Number(w.toFixed(2)).toString(); }

  /* 按语义顺序排好的视图（不改动原始数组，勾选先后仍被保留） */
  function viewList(list) {
    list = visiblePrompts(list);
    if (!state.autoOrder) return list;
    return list
      .map((it, i) => ({ it, i }))
      .sort((a, b) => rankOf(a.it) - rankOf(b.it) || a.i - b.i)
      .map(x => x.it);
  }

  function buildText(list) {
    list = visiblePrompts(list);
    if (!list.length) return '';
    return list.map(it => {
      let en = it.en;
      if (state.syntax === 'plain') return en;
      if (state.syntax === 'nai') {
        const w = it.w || 1;
        if (w > 1.001) {
          const n = clamp(Math.round((w - 1) / 0.05), 1, 8);
          return '{'.repeat(n) + en + '}'.repeat(n);
        }
        if (w < 0.999) {
          const n = clamp(Math.round((1 - w) / 0.05), 1, 8);
          return '['.repeat(n) + en + ']'.repeat(n);
        }
        return en;
      }
      if (state.escape) en = en.replace(/[()[\]]/g, m => '\\' + m);
      if (it.w && Math.abs(it.w - 1) > 0.001) return '(' + en + ':' + fmtW(it.w) + ')';
      return en;
    }).join(', ');
  }

  function renderSelected() {
    const list = viewList(currentList());
    const locked = state.autoOrder;
    if (!list.length) {
      el.selList.innerHTML = `<div class="sel-empty">${state.mode === 'pos'
        ? '还没有选择提示词<br>点左侧标签即可加入（Shift+点击 = 权重 1.2）'
        : '负面提示词为空<br>切到「负面」后可以挑选禁忌项'}</div>`;
    } else {
      el.selList.innerHTML = list.map(it => `
        <div class="sel-item ${state.mode === 'neg' ? 'neg' : ''}${it.kind === 'text' ? ' text-item' : ''}" data-key="${esc(it.key)}" draggable="true">
          <span class="grip" title="按住这里拖动排序（会自动切到手动排序）">⠿</span>
          <button data-act="up" title="${locked ? '语义排序开启时不可手动移动' : '上移'}" ${locked ? 'disabled' : ''}>↑</button>
          <button data-act="down" title="${locked ? '语义排序开启时不可手动移动' : '下移'}" ${locked ? 'disabled' : ''}>↓</button>
          <span class="sel-txt" data-editable="1" data-en="${esc(it.en)}" data-zh="${esc(it.zh || '')}" title="${esc(it.en)}${it.zh ? ' — ' + esc(it.zh) : ''}（点一下改英文，↑↓ 或 ×N 改权重）">${it.kind === 'text' ? '<span class="txt-badge" title="文本提示词：自然语言短句">📝</span>' : ''}${esc(it.en)}${state.showZh ? trSpan(it.en, it.zh) : ''}<span class="w" data-wedit="1" title="点一下直接改权重">×${fmtW(it.w || 1)}</span></span>
          <button data-act="dec" title="权重 -0.05">−</button>
          <button data-act="inc" title="权重 +0.05">＋</button>
          <button class="del" data-act="del" title="移除">×</button>
        </div>`).join('');
    }
    renderOutput();
    renderNav();
    if (embedded && routedPage === 'characters') renderCharGrid();
    if (embedded && routedPage === 'presets') renderPresetModal();
  }

  function renderOutput() {
    const list = viewList(currentList());
    const text = buildText(list);
    const selectedCount = visiblePrompts(state.sel).length + visiblePrompts(state.neg).length;
    const jump = $('#jumpComposer');
    if (jump) jump.textContent = '已选 ' + selectedCount + ' 项 ↓';
    const embeddedJump = $('#embeddedJumpComposer');
    if (embeddedJump) embeddedJump.textContent = '已选 ' + selectedCount + ' 项 ↓';
    $$('.page-composer-jump').forEach(b => b.textContent = '查看已选 ' + selectedCount + ' 项 ↓');
    el.output.value = text;
    const chars = text.length;
    const hidden = currentList().length - list.length;
    el.outStat.textContent = `${list.length} 个标签 · 约 ${Math.ceil(chars / 4)} tokens` + (hidden ? ` · R18 已隐藏 ${hidden} 项` : '');
    updateWarn();
  }

  const CONFLICTS = [
    ['1girl', '1boy', '同时选了 1girl 与 1boy'],
    ['1girl', '2boys', '同时选了 1girl 与 2boys'],
    ['solo', 'multiple girls', 'solo 与 multiple girls 冲突'],
    ['closed eyes', 'looking at viewer', '闭眼与看向观者通常矛盾'],
    ['day', 'night', '白天与夜晚冲突'],
    ['indoors', 'outdoors', '室内与室外冲突'],
    ['summer', 'winter', '夏天与冬天冲突'],
    ['full body', 'close-up', '全身与特写冲突']
  ];

  function updateWarn() {
    const set = new Set(state.sel.map(i => i.key));
    const hits = CONFLICTS.filter(([a, b]) => set.has(norm(a)) && set.has(norm(b))).map(c => c[2]);
    el.warn.hidden = hits.length === 0;
    el.warn.textContent = hits.length ? '⚠ ' + hits.join('；') : '';
  }

  function renderCharChip() {
    if (!state.chars || !state.chars.length) {
      el.charChip.hidden = true;
      el.charChip.innerHTML = '';
      return;
    }
    el.charChip.hidden = false;
    const shown = state.chars.filter(c => promptVisible(c.tag));
    if (!shown.length) { el.charChip.hidden = true; el.charChip.innerHTML = ''; return; }
    const chips = shown.map(c => {
      const hit = CHARS.find(x => x.key === c.key);
      const nm = hit ? hit.name : (c.name || c.key);
      return '<span class="char-chip" data-cchar="' + esc(c.key) + '" title="点一下移除「' + esc(nm) + '」">🧝 ' + esc(nm) + ' ⨯</span>';
    });
    if (shown.length > 1) {
      chips.push('<span class="char-chip chip-all" data-cchar="__all" title="解除全部角色联动">全部解除</span>');
    }
    el.charChip.innerHTML = chips.join('');
  }

  /* =====================================================================
     5. 操作
     ===================================================================== */

  function addTag(en, zh, weight, kind) {
    const list = currentList();
    const k = norm(en);
    if (!k || !promptVisible(en)) return false;
    const existing = list.find(i => i.key === k);
    if (existing) { if (existing.groupOwners) existing.groupOnly = false; return false; }
    const it = { key: k, en: en.trim(), zh: zh || zhLookup(en), w: weight || 1 };
    if (kind) it.kind = kind;
    list.push(it);
    queueTr(it.en);
    return true;
  }

  function toggleTag(en, shift) {
    const list = currentList();
    const k = norm(en);
    if (!promptVisible(en)) return;
    const i = list.findIndex(x => x.key === k);
    if (i >= 0) {
      list.splice(i, 1);
    } else {
      list.push({ key: k, en: en.trim(), zh: zhLookup(en), w: shift ? 1.2 : 1 });
      queueTr(en);
    }
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), 1600);
  }

  async function copyText(text) {
    if (!text) { toast('还没有内容可以复制'); return; }
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制到剪贴板');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('已复制到剪贴板'); }
      catch (e2) { toast('复制失败，请手动选中文本'); }
      document.body.removeChild(ta);
    }
  }

  /* ---------- 角色 ---------- */

  /* 把角色本体 + 其服饰/发饰/体型标签一起放进已选，
     返回实际新增的自动标签条数。手动点角色和 AI 选词都走这里。 */
  /* 所有角色自带的标签并集（给别处判断"这个标签是角色带进来的"用） */
  function syncCharTags() {
    const s = new Set();
    (state.chars || []).forEach(c => (c.tags || []).forEach(t => s.add(t)));
    stateCharTags = [...s];
    return stateCharTags;
  }

  // Keep track of the sources of each positive tag. Removing a card must not
  // remove a tag that was selected manually or is still used by another card.
  function claimGroupTag(source, en, zh) {
    const key = norm(en);
    if (!key || !promptVisible(en)) return false;
    let item = state.sel.find(t => t.key === key);
    const added = !item;
    if (!item) {
      item = { key, en: en.trim(), zh: zh || zhLookup(en), w: 1, groupOnly: true };
      state.sel.push(item);
      queueTr(en);
    }
    item.groupOwners = [...new Set([...(item.groupOwners || []), source])];
    return added;
  }

  function releaseGroup(source, keepItems = false) {
    state.sel = state.sel.filter(item => {
      if (!(item.groupOwners || []).includes(source)) return true;
      item.groupOwners = item.groupOwners.filter(owner => owner !== source);
      if (keepItems) item.groupOnly = false;
      return item.groupOwners.length > 0 || !item.groupOnly;
    });
  }

  function restoreGroupOwners(version) {
    if (version === 1) return;
    // Legacy character selections stored their added-tag keys separately.
    state.chars = state.chars.map(c => {
      const hit = CHARS.find(x => x.key === c.key);
      const tags = Array.isArray(c.tags) ? c.tags : hit ? [norm(hit.tag), ...hit.auto.map(a => norm(a.en))] : [];
      tags.forEach(key => {
        const item = state.sel.find(t => t.key === key);
        if (!item) return;
        item.groupOwners = [...new Set([...(item.groupOwners || []), 'character:' + c.key])];
        item.groupOnly = true;
      });
      return Object.assign({}, c, { tags });
    });
  }

  function expandCharacter(c) {
    if (!c || !c.tag || !promptVisible(c.tag)) return 0;
    const source = 'character:' + c.key;
    const entries = [{en:c.tag, zh:c.charZh}, ...c.auto].filter(t => promptVisible(t.en));
    const tags = [...new Set(entries.map(t => norm(t.en)))];
    let added = 0;
    entries.forEach(t => { if (claimGroupTag(source, t.en, t.zh)) added++; });
    state.chars = state.chars.filter(x => x.key !== c.key);
    state.chars.push({ key: c.key, name: c.name, tag: c.tag, charZh: c.charZh, tags });
    syncCharTags();
    return added;
  }

  function refreshGroupSelection() {
    state.mode = 'pos';
    syncModeSeg();
    renderSelected();
    renderGrid();
    renderCharChip();
    if (!embedded) { renderCharGrid(); renderPresetModal(); }
    save();
  }

  function removeCharacter(key) {
    if (!state.chars.some(x => x.key === key)) return;
    releaseGroup('character:' + key);
    state.chars = state.chars.filter(x => x.key !== key);
    syncCharTags();
    refreshGroupSelection();
  }

  function applyCharacter(key) {
    commitOutput();
    const c = CHARS.find(x => x.key === key);
    if (!c || !promptVisible(c.tag)) return;
    if (state.chars.some(x => x.key === key)) { removeCharacter(key); return; }
    expandCharacter(c);
    refreshGroupSelection();
  }

  function clearCharacter() {
    state.chars.forEach(c => releaseGroup('character:' + c.key));
    state.chars = [];
    syncCharTags();
    refreshGroupSelection();
  }

  /* ---------- 预设 ---------- */
  function applyPreset(key) {
    commitOutput();
    const p = PRESETS.find(x => x.key === key);
    if (!p || (!siteAdultAllowed() && p.adult)) return;
    const source = 'preset:' + key;
    if (state.appliedPresets.includes(key)) {
      releaseGroup(source);
      state.appliedPresets = state.appliedPresets.filter(x => x !== key);
    } else {
      visiblePrompts(p.tags).forEach(t => claimGroupTag(source, t.en, t.zh));
      state.appliedPresets.push(key);
    }
    refreshGroupSelection();
  }

  /* ---------- 提示词存档 ---------- */

  const SAVES_KEY = 'pg_saves_v1';

  function readSaves() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVES_KEY) || '[]');
      return Array.isArray(d) ? d.filter(x => x && x.id) : [];
    } catch (e) { return []; }
  }

  const SAVES = readSaves();

  function persistSaves() {
    try { localStorage.setItem(SAVES_KEY, JSON.stringify(SAVES)); }
    catch (e) { toast('存档太多，浏览器存不下了'); }
  }

  function nowText() {
    const d = new Date();
    const p2 = n => (n < 10 ? '0' + n : '' + n);
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) +
      ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  function copyItems(list) {
    return list.map(x => {
      const it = { en: x.en, zh: x.zh || '', w: typeof x.w === 'number' ? x.w : 1 };
      if (x.kind) it.kind = x.kind;
      if (Array.isArray(x.groupOwners)) { it.groupOwners = x.groupOwners.slice(); it.groupOnly = x.groupOnly === true; }
      return it;
    });
  }

  function saveSummary(s) {
    const n = (s.sel || []).length;
    const m = (s.neg || []).length;
    const names = (Array.isArray(s.chars) ? s.chars : (s.char ? [s.char] : [])).map(x => x && x.name).filter(Boolean);
    const c = names.length ? ' · ' + names.join(' + ') : '';
    return n + ' 个正向' + (m ? ' / ' + m + ' 个负向' : '') + c;
  }

  function renderSaves() {
    const list = $('#saveList');
    if (!list) return;
    if (!SAVES.length) {
      list.innerHTML = '<div class="save-empty">还没有存档。调好一套提示词后，点上面的「保存当前」。</div>';
    } else {
      list.innerHTML = SAVES.map(s => `
        <div class="save-item">
          <div class="sv-main" data-sload="${esc(s.id)}" title="点击载入">
            <div class="sv-name">${esc(s.name)}</div>
            <div class="sv-meta">${esc(saveSummary(s))} · ${esc(s.at || '')}</div>
          </div>
          <div class="sv-acts">
            <button class="mini" data-sload="${esc(s.id)}" title="载入">⤵</button>
            <button class="mini" data-sdel="${esc(s.id)}" title="删除">🗑</button>
          </div>
        </div>`).join('');
    }
    const foot = $('#saveFoot');
    if (foot) {
      foot.textContent = SAVES.length
        ? '共 ' + SAVES.length + ' 份存档 · 存在这台电脑的浏览器里，数量不限'
        : '存档只存在这台电脑的浏览器里，数量不限。';
    }
  }

  function saveCurrent() {
    if (!state.sel.length) { toast('当前还没有选标签，先挑几个'); return; }
    const nameEl = $('#saveName');
    const typed = nameEl ? String(nameEl.value || '').trim() : '';
    const name = typed || ('存档 ' + (SAVES.length + 1) + ' · ' + nowText());
    SAVES.unshift({
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name,
      at: nowText(),
      sel: copyItems(state.sel),
      neg: copyItems(state.neg),
      chars: state.chars.map(c => ({ ...c, tags: (c.tags || []).slice() })),
      appliedPresets: state.appliedPresets.slice(), groupVersion: 1
    });
    persistSaves();
    if (nameEl) nameEl.value = '';
    renderSaves();
    toast('已存一份「' + name + '」');
  }

  function loadSave(id) {
    const item = SAVES.find(x => x.id === id);
    if (!item) return;
    state.sel = (item.sel || []).filter(x => x && x.en).map(fixItem);
    state.neg = (item.neg || []).filter(x => x && x.en).map(fixItem);
    state.chars = Array.isArray(item.chars)
      ? item.chars.filter(c => c && c.key)
      : (item.char && item.char.key ? [item.char] : []);
    state.appliedPresets = Array.isArray(item.appliedPresets) ? item.appliedPresets.slice() : [];
    restoreGroupOwners(item.groupVersion);
    syncCharTags();
    renderCharChip();
    state.highlight = null;
    state.mode = 'pos';
    syncModeSeg();
    closeModal('modalSaves');
    renderSelected();
    renderGrid();
    renderOutput();
    updateWarn();
    save();
    toast('已载入「' + item.name + '」，' + state.sel.length + ' 个标签');
  }

  function deleteSave(id) {
    const item = SAVES.find(x => x.id === id);
    if (!item) return;
    if (!confirm('删除存档「' + item.name + '」？')) return;
    SAVES.splice(SAVES.indexOf(item), 1);
    persistSaves();
    renderSaves();
    toast('已删除');
  }

  function deleteAllSaves() {
    if (!SAVES.length) { toast('现在没有存档'); return; }
    if (!confirm('删掉全部 ' + SAVES.length + ' 份存档？删了就找不回来了。')) return;
    SAVES.length = 0;
    persistSaves();
    renderSaves();
    toast('存档已清空');
  }

  /* ---------- 随机生成 ---------- */

  const SCENES = {
    portrait: { name: '角色特写', cats: ['base', 'body', 'hair', 'face', 'expression', 'clothing', 'accessory', 'lighting', 'camera', 'composition'] },
    full: { name: '全身立绘', cats: ['base', 'body', 'hair', 'face', 'expression', 'pose', 'clothing', 'accessory', 'lighting', 'camera', 'composition'] },
    scenery: { name: '场景插画', cats: ['base', 'body', 'hair', 'face', 'expression', 'pose', 'clothing', 'environment', 'weather', 'lighting', 'props'] }
  };

  const RAND_DENY = /\b(nsfw|explicit|questionable|sensitive|nude|topless|bottomless|rating)\b/i;

  const rand = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;

  function pickTag(catId) {
    const c = CATS.find(x => x.id === catId);
    if (!c) return null;
    const pool = siteAdultAllowed() ? c.tags : visiblePrompts(c.tags).filter(t => !RAND_DENY.test(t.en));
    if (!pool.length) return null;
    return rand(pool);
  }

  function generateRandom() {
    const out = [];
    const seen = new Set();
    const push = (t) => {
      if (!t || !promptVisible(t)) return;
      const k = norm(t.en);
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ en: t.en, zh: t.zh || zhLookup(t.en) });
    };

    if ($('#randQuality').checked) {
      push({ en: 'masterpiece', zh: '杰作' });
      push({ en: 'best quality', zh: '最佳质量' });
    }
    if ($('#randArtist').checked) push(pickTag('artist'));

    const scene = SCENES[state.randomScene] || SCENES.portrait;
    scene.cats.forEach(id => {
      if (id === 'base') {
        const c = CATS.find(x => x.id === 'base');
        if (c) {
          const pool = c.tags.filter(t => !RAND_DENY.test(t.en) && !/\b(boy|boys|man|men|male|multiple|crowd)\b/i.test(t.en));
          push(rand(pool));
        }
        return;
      }
      if (chance(0.78)) push(pickTag(id));
    });

    /* 由绘影 R18 总开关控制随机分类池。 */
    if (siteAdultAllowed() && Math.random() < 0.85) {
      const pool = CATS.filter(c => isNsfwCat(c.id));
      if (pool.length) {
        push(pickTag(rand(pool).id));
        if (chance(0.35)) push(pickTag(rand(pool).id));
      }
    }

    if ($('#randDice').checked) {
      const extra = clamp(state.randomN, 2, 20);
      const all = catsForRandom();
      for (let i = 0; i < extra; i++) {
        const c = rand(all);
        push(pickTag(c.id));
      }
    }

    state.randomSet = out;
    renderRandom();
    if (!out.length) toast('标签库为空，无法生成');
  }

  function renderRandom() {
    const list = visiblePrompts(state.randomSet || []);
    $('#randChips').innerHTML = list.map((t, i) =>
      `<span class="pill" data-i="${state.randomSet.indexOf(t)}" title="点击移除">${esc(t.en)}${(state.showZh && t.zh) ? `<span class="zh">(${esc(t.zh)})</span>` : ''}</span>`
    ).join('');
    const text = list.map(t => t.en).join(', ');
    $('#randOutput').value = text;
    $('#randStat').textContent = `${list.length} 个标签 · 约 ${Math.ceil(text.length / 4)} tokens`;
  }

  /* ---------- 翻译 ---------- */

  function normalizeEn(s) {
    return String(s).toLowerCase().replace(/[.!?。！？]+$/g, '').replace(/\s+/g, ' ').trim();
  }

  function isChinese(s) { return /[\u4e00-\u9fff]/.test(s); }

  /* 中文虚词：跳过但不当作未识别，保证「站在雨中的天台」也能拆出 rain rooftop */
  const SKIP_CH = new Set('的了着地得之在是中上里外内边下把被和与及或些');

  function translateSegment(seg) {
    const parts = [];
    const miss = [];
    let i = 0;
    let unknown = '';
    const flush = () => {
      if (!unknown) return;
      if (!PARTICLES.test(unknown)) miss.push(unknown);
      unknown = '';
    };
    while (i < seg.length) {
      const ch = seg[i];
      if (SKIP_CH.has(ch)) { flush(); i++; continue; }
      let hit = null;
      const maxL = Math.min(MAX_KEY, seg.length - i);
      for (let L = maxL; L >= 1; L--) {
        const k = seg.substr(i, L);
        if (DICT.has(k)) { hit = { v: DICT.get(k), L }; break; }
      }
      if (hit) {
        flush();
        if (hit.v) parts.push(hit.v);
        i += hit.L;
      } else {
        unknown += ch;
        i++;
      }
    }
    flush();
    return { en: normalizeEn(dedupeWords(parts.join(' '))), miss };
  }

  function dedupeWords(s) {
    const out = [];
    String(s).split(/\s+/).forEach(w => {
      if (!w) return;
      if (out.length && out[out.length - 1] === w) return;
      out.push(w);
    });
    return out.join(' ');
  }

  function translateText(text) {
    const segs = String(text).split(/[\n,，、;；/|]+/).map(s => s.trim()).filter(Boolean);
    const items = [];
    segs.forEach(seg => {
      if (!isChinese(seg)) {
        items.push({ en: normalizeEn(seg), zh: translateToZh(seg), miss: [], raw: seg });
        return;
      }
      const r = translateSegment(seg);
      items.push({ en: r.en, zh: seg, miss: r.miss, raw: seg });
    });
    return items;
  }

  /* ---------- 联网翻译 ----------
     优先走本地服务 /api/translate（可用大模型，质量最好），
     服务没开或失败时直连 MyMemory。两者都失败才抛错。
     长文本按句切块，避免 MyMemory 的 500 字节限制。 */
  function cleanTranslated(t, to) {
    let s = String(t || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
    s = s.replace(/[。.]+$/g, '').trim();
    if (to === 'en') {
      s = s.replace(/[，、；;]+/g, ', ').replace(/\s*,\s*/g, ', ').trim();
      if (/^[A-Z]/.test(s) && !/^[A-Z]{2,}/.test(s)) s = s.charAt(0).toLowerCase() + s.slice(1);
    } else {
      s = s.replace(/,\s*/g, '，').trim();
    }
    return s;
  }

  function splitForApi(text, max) {
    const whole = String(text).trim();
    if (whole.length <= max) return [whole];
    const chunks = [];
    let buf = '';
    whole.split(/(?<=[。！？.!?\n])/).forEach(seg => {
      if ((buf + seg).length > max && buf) { chunks.push(buf); buf = seg; }
      else buf += seg;
    });
    if (buf) chunks.push(buf);
    return chunks.filter(Boolean);
  }

  /* 只有配置里填的是本机服务地址时才走 /api/translate，
     填的是模型接口（或留空）就直连 MyMemory，别把中文 POST 给模型域名 */
  function translateEndpoint() {
    try {
      if (typeof aiCfg !== 'undefined' && aiCfg && aiCfg.base && aiIsServer()) return aiCfg.base;
      if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) return location.origin;
    } catch (e) { /* ignore */ }
    return '';
  }

  async function fetchT(url, opts, ms) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(url, Object.assign({}, opts || {}, { signal: ctl.signal })); }
    finally { clearTimeout(timer); }
  }

  async function serverTranslate(text, from, to) {
    // MyMemory 单次上限 500 字节：中文按 150 字切
    const chunks = splitForApi(text, from === 'zh-CN' ? 150 : 400);
    const parts = [];
    for (const chunk of chunks) {
      parts.push(await translateChunk(chunk, from, to));
    }
    return parts.join(to === 'en' ? ', ' : '');
  }

  async function translateChunk(q, from, to) {
    const base = translateEndpoint();
    if (base) {
      try {
        const r = await fetchT(base + '/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            q, from, to,
            apiKey: (typeof aiCfg !== 'undefined' && aiCfg.key) || '',
            model: (typeof aiCfg !== 'undefined' && aiCfg.model) || ''
          })
        }, 9000);
        if (r.ok) {
          const d = await r.json();
          if (d && d.text) return cleanTranslated(d.text, to);
        }
      } catch (e) { /* 服务未启动，继续走直连 */ }
    }
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) +
      '&langpair=' + encodeURIComponent(from + '|' + to);
    const res = await fetchT(url, {}, 9000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const t = j && j.responseData && j.responseData.translatedText;
    if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(String(t))) throw new Error('在线翻译暂无结果');
    return cleanTranslated(t, to);
  }

  async function onlineTranslate(q) { return serverTranslate(q, 'zh-CN', 'en'); }
  async function onlineTranslateToZh(q) { return serverTranslate(q, 'en', 'zh-CN'); }

  /* ---------- 英 → 中（反向翻译） ----------
     先用本地词典逐词查，查不到才回退到在线接口。 */
  function zhOf(en) {
    const k = norm(en);
    if (!k) return '';
    if (REV.has(k)) return REV.get(k);
    if (INDEX.has(k)) return INDEX.get(k).zh || '';
    const bare = k.replace(/^\(+|\)+$/g, '');
    if (REV.has(bare)) return REV.get(bare);
    return '';
  }

  /* 去掉 SD 权重括号，只留下裸标签：((silver hair:1.2)) → silver hair */
  function stripWeight(t) { return t.replace(/:\s*\d*\.?\d+\s*$/, '').trim(); }

  function bareToken(s) {
    let t = String(s).trim().replace(/\\\(/g, '(').replace(/\\\)/g, ')');
    const alt = t.match(/^\[([^\[\]]+):([^\[\]]+):[\d.]+\]$/);
    if (alt) t = alt[2].trim();
    t = stripWeight(t);
    for (let i = 0; i < 4; i++) {
      if (!(/^[(\[{]/.test(t) && /[)\]}]$/.test(t))) break;
      t = stripWeight(t.slice(1, -1));
    }
    return t;
  }

  function translateToZh(text) {
    const segs = String(text).split(/[\n,;|]+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    segs.forEach(seg => {
      const whole = zhOf(bareToken(seg));
      if (whole) { out.push(whole); return; }
      const words = bareToken(seg).split(/\s+/).filter(Boolean);
      const parts = [];
      let i = 0;
      while (i < words.length) {
        let hit = '';
        for (let L = Math.min(4, words.length - i); L >= 1; L--) {
          const z = zhOf(words.slice(i, i + L).join(' '));
          if (z) { hit = z; i += L; break; }
        }
        if (hit) parts.push({ t: hit, zh: true });
        else { parts.push({ t: words[i], zh: false }); i++; }
      }
      let s = '';
      parts.forEach((p, idx) => {
        if (idx > 0 && !(p.zh && parts[idx - 1].zh)) s += ' ';
        s += p.t;
      });
      out.push(s);
    });
    return out.join('，');
  }

  /* 英→中：先 Google 免费端点，挂了再 MyMemory，两个都挂才认输 */
  async function gTranslate(q) {
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=' +
      encodeURIComponent(q);
    const res = await fetchT(url, {}, 9000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const seg = (Array.isArray(j) && Array.isArray(j[0])) ? j[0].map(x => (x && x[0]) || '').join('') : '';
    if (!seg) throw new Error('无结果');
    return String(seg).trim();
  }

  async function mmTranslate(q) {
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|zh-CN';
    const res = await fetchT(url, {}, 9000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const t = j && j.responseData && j.responseData.translatedText;
    if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(String(t))) throw new Error('无结果');
    return String(t).trim();
  }

  async function onlineTranslateToZh(q) {
    const text = String(q || '').trim();
    if (!text) return '';
    let lastErr = null;
    for (const fn of [mmTranslate, gTranslate]) {
      try {
        const t = await fn(text);
        if (t) return t;
      } catch (e) { lastErr = e; }
    }
    throw (lastErr || new Error('在线翻译暂无结果'));
  }

  function renderPreview(items, box) {
    box.innerHTML = visiblePrompts(items).map(it => {
      if (!it.en) return '';
      const bad = it.miss && it.miss.length;
      const zh = it.zh || zhLookup(it.en);
      return `<span class="pill${bad ? ' bad' : ''}" title="${bad ? '未识别：' + esc(it.miss.join('、')) : ''}">${esc(it.en)}${(state.showZh && zh) ? `<span class="zh">(${esc(zh)})</span>` : ''}${bad ? ' ⚠' : ''}</span>`;
    }).join('');
  }

  /* =====================================================================
     5.5 逆向识别：把一整段现成提示词还原成「已勾选」状态
     ===================================================================== */

  const CHAR_BY_TAG = new Map();
  CHARS.forEach(c => CHAR_BY_TAG.set(norm(c.tag), c));
  /* 去空格索引：hu tao (genshin impact) 也能被 hutao 命中 */
  const CHAR_FLAT = new Map();
  CHARS.forEach(c => CHAR_FLAT.set(norm(c.tag).replace(/\s+/g, ''), c));

  const PLURAL_RE = /(?:es|s)$/;

  /* 把单个片段清洗成 { s, w }：
     支持 (tag:1.2)、{{tag}}、[tag]、[a:b:0.5]、\( 转义、<lora:…>、下划线写法 */
  function cleanToken(raw) {
    let s = String(raw)
      .replace(/\\\(/g, '(').replace(/\\\)/g, ')')
      .replace(/\\\[/g, '[').replace(/\\\]/g, ']')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\bBREAK\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    let w = 1;

    const mw = s.match(/^\((.+?):\s*([0-9]*\.?[0-9]+)\s*\)$/);
    if (mw) { s = mw[1].trim(); w = clamp(parseFloat(mw[2]) || 1, 0.1, 3); }

    for (let g = 0; g < 8; g++) {
      if (/^\{\{[\s\S]*\}\}$/.test(s)) { s = s.slice(2, -2).trim(); w *= 1.1; continue; }
      if (/^\{[^{}]*\}$/.test(s)) { s = s.slice(1, -1).trim(); w *= 1.05; continue; }
      if (/^\[\[[\s\S]*\]\]$/.test(s)) { s = s.slice(2, -2).trim(); w /= 1.1; continue; }
      if (/^\[[^\[\]]*\]$/.test(s)) {
        const inner = s.slice(1, -1).trim();
        const seg = inner.split(':');
        /* [from:to:when] 这种 prompt editing 取 to */
        s = (seg.length >= 2 && seg[1].trim()) ? seg[1].trim() : inner;
        w /= 1.05;
        continue;
      }
      /* SD 的 (tag) 权重写法；只在括号包住整段时剥离，避免拆坏 suzuran (arknights) */
      if (wrapsWhole(s)) { s = s.slice(1, -1).trim(); w *= 1.1; continue; }
      break;
    }
    return { s: s.replace(/\s+/g, ' ').trim(), w: Number(w.toFixed(2)) };
  }

  function wrapsWhole(s) {
    if (s[0] !== '(' || s[s.length - 1] !== ')') return false;
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') {
        depth--;
        if (depth === 0) return i === s.length - 1;
      }
    }
    return false;
  }

  /* 把一个英文/中文片段匹配回标签库，尽量宽容 */
  function resolveOne(name, fuzzy) {
    const cands = [name];
    const push = v => { if (v && !cands.includes(v)) cands.push(v); };
    const unesc = v => v.replace(/\\([()\[\]{}])/g, '$1');   // 还原 \( \) 转义
    push(unesc(name));              // encore \(wuthering waves\)
    const a = name.replace(/_/g, ' ');
    if (a !== name) cands.push(a);
    const b = name.replace(/[.。,，!！?？~～:：]+$/g, '').trim();
    if (b && b !== name) cands.push(b);
    const c3 = name.replace(/\s*\((?!.*\))/g, ' (').trim();
    if (c3 !== name) cands.push(c3);

    const hit = k => {
      if (INDEX.has(k)) return { en: INDEX.get(k).en, zh: INDEX.get(k).zh, key: k, char: CHAR_BY_TAG.get(k) || null };
      if (CHAR_BY_TAG.has(k)) { const c = CHAR_BY_TAG.get(k); return { en: c.tag, zh: c.charZh, key: k, char: c }; }
      return null;
    };

    for (const c of cands) {
      const r = hit(norm(c));
      if (r) return r;
    }
    /* 悬空左括号被截断：encore (wuthering waves */
    for (const c of cands) {
      const fixed = c.replace(/\s*\([^)]*$/, '').trim();
      if (fixed && fixed !== c) { const r = hit(norm(fixed)); if (r) return r; }
    }
    /* 去空格 / 去掉悬空括号再比一次：hutao -> hu tao (genshin impact) */
    for (const c of cands) {
      const f = norm(unesc(c).replace(/\s*\([^)]*$/, '')).replace(/\s+/g, '');
      if (f.length < 4) continue;
      if (CHAR_FLAT.has(f)) {
        const ch = CHAR_FLAT.get(f);
        return { en: ch.tag, zh: ch.charZh, key: norm(ch.tag), char: ch };
      }
      let found = null;
      for (const [k, ch] of CHAR_FLAT) {
        if (k.startsWith(f + '(')) { found = ch; break; }
      }
      if (found) return { en: found.tag, zh: found.charZh, key: norm(found.tag), char: found };
    }
    if (!fuzzy) return null;

    /* 复数 / 单数 */
    for (const c of cands) {
      const k = norm(c);
      if (PLURAL_RE.test(k)) {
        const r = hit(k.replace(PLURAL_RE, '')) || hit(k.replace(/s$/, ''));
        if (r) return r;
      } else {
        const r = hit(k + 's');
        if (r) return r;
      }
    }
    /* 省略了括号后缀：suzuran → suzuran (arknights) */
    for (const c of cands) {
      const k = norm(c);
      if (!k || k.includes('(')) continue;
      for (const [key, v] of INDEX) {
        if (key.startsWith(k + ' (') || key.startsWith(k + '(')) {
          return { en: v.en, zh: v.zh, key, char: CHAR_BY_TAG.get(key) || null };
        }
      }
    }
    /* 中文片段先翻译再匹配 */
    if (isChinese(name)) {
      const t = translateSegment(name);
      if (t.en) {
        const k = norm(t.en);
        const r = hit(k);
        if (r) return r;
        if (t.en.split(/\s+/).length > 1) {
          const first = hit(norm(t.en.replace(/\s+\S+$/, '')));
          if (first) return first;
        }
      }
    }
    return null;
  }

  function splitPromptTokens(text) {
    return String(text)
      .replace(/<[^>]*>/g, ' ')
      .split(/[,\n，、;；|]+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  /* 自动区分正/负面段落，并丢掉 WebUI 的生成参数尾巴 */
  function splitPromptSections(text) {
    let src = String(text);
    const cut = src.search(/(?:^|\n)\s*(?:steps|sampler|cfg scale|seed|size|model|model hash|denoising strength|clip skip|version)\s*:/i);
    if (cut >= 0) src = src.slice(0, cut);
    const m = src.match(/(?:negative\s*prompt|负面提示词|反向提示词|负向提示词)\s*[:：]?/i);
    if (!m) return { pos: src, neg: '' };
    return { pos: src.slice(0, m.index), neg: src.slice(m.index + m[0].length) };
  }

  function analyzePrompt(text, opts) {
    const sections = opts.smart ? splitPromptSections(text) : { pos: text, neg: '' };

    const side = t => {
      const matched = [];
      const unknown = [];
      const seen = new Map();
      splitPromptTokens(t).forEach(raw => {
        const c = cleanToken(raw);
        if (!c.s || c.s.length < 2) return;
        const r = resolveOne(c.s, opts.fuzzy);
        if (!r) { if (!unknown.includes(c.s)) unknown.push(c.s); return; }
        const prev = seen.get(r.key);
        if (prev) { prev.w = Math.max(prev.w, c.w); return; }
        const item = { en: r.en, zh: r.zh, key: r.key, w: c.w, char: r.char, raw: c.s };
        seen.set(r.key, item);
        matched.push(item);
      });
      return { matched, unknown };
    };

    return { pos: side(sections.pos), neg: side(sections.neg) };
  }

  function detectPreset(res) {
    const keys = new Set(res.pos.matched.map(i => i.key));
    let best = null;
    PRESETS.forEach(p => {
      if (!p.tags.length) return;
      const hit = p.tags.filter(t => keys.has(norm(t.en))).length;
      const ratio = hit / p.tags.length;
      if (ratio >= 0.75 && (!best || ratio > best.ratio)) best = { p, ratio, hit };
    });
    return best;
  }

  /* 把识别结果真正写进 已选 / 负面 */
  function applyParsed(res, opts) {
    if (opts.wipe) {
      state.sel = [];
      state.neg = [];
      state.chars = [];
      state.appliedPresets = [];
      stateCharTags = [];
    }

    let added = 0;
    let chars = 0;

    const put = (list, it) => {
      const k = it.key || norm(it.en);
      const exist = list.find(x => x.key === k);
      if (exist) {
        if ((it.w || 1) > (exist.w || 1)) exist.w = it.w;
        return false;
      }
      list.push({ key: k, en: it.en, zh: it.zh || zhLookup(it.en), w: it.w || 1 });
      return true;
    };

    const applyChar = c => {
      expandCharacter(c);
      chars++;
    };

    res.pos.matched.forEach(it => {
      if (it.char) applyChar(it.char);
      else if (put(state.sel, it)) added++;
    });
    res.neg.matched.forEach(it => {
      if (!it.char && put(state.neg, it)) added++;
    });

    let custom = 0;
    if (opts.addUnknown) {
      const addUnknown = (en, list) => {
        if (!en || en.length > 60) return;
        if (!state.custom.some(t => norm(t.en) === norm(en))) {
          state.custom.push({ en, zh: zhLookup(en) || trGet(en) });
          idxAdd(en, zhLookup(en) || trGet(en));
          custom++;
          queueTr(en);
        }
        if (list && put(list, { en, zh: zhLookup(en) || trGet(en), key: norm(en), w: 1 })) added++;
      };
      res.pos.unknown.forEach(en => addUnknown(en, state.sel));
      res.neg.unknown.forEach(en => addUnknown(en, state.neg));
      /* 粘完就开始翻，不等界面渲染 */
      const pend = [...res.pos.unknown, ...res.neg.unknown].filter(w => w && !trGet(w) && !zhOf(w));
      if (pend.length) queueTr(pend);
    }

    state.mode = 'pos';
    syncModeSeg();
    if (opts.wipe) state.cat = 'all';
    state.highlight = new Set(res.pos.matched.map(i => i.key));
    clearTimeout(state._hlTimer);
    state._hlTimer = setTimeout(() => { state.highlight = null; renderGrid(); }, 9000);
    renderAll();
    save();
    return { added, chars, custom };
  }

  function renderParsePreview(res) {
    const meta = detectPreset(res);
    const unk = [...res.pos.unknown, ...res.neg.unknown];

    const pills = arr => arr.map(it =>
      `<span class="pill" title="${esc(it.raw || it.en)}">${esc(it.en)}` +
      (it.w !== 1 ? `<b>:${it.w}</b>` : '') +
      (it.char ? ' <i>角色</i>' : '') +
      `</span>`
    ).join('');

    const parts = [];
    if (res.pos.matched.length) parts.push(pills(res.pos.matched));
    if (res.neg.matched.length) parts.push('<span class="parse-sep">负面</span>' + pills(res.neg.matched));
    $('#parseChips').innerHTML = parts.join('') || '<span class="muted">没有识别到任何标签</span>';

    const box = $('#parseUnknownBox');
    box.hidden = !unk.length;
    box.innerHTML = unk.length
      ? `<div class="parse-unknown-head">未收录 ${unk.length} 个${$('#parseUnknown').checked ? '（应用时会加入自定义）' : '（会被忽略）'}</div>` +
        unk.map(u => {
          const z = trGet(u) || zhOf(u);
          return `<span class="pill bad" data-tr="${esc(u)}">${esc(u)}` +
            (z ? ` <i>${esc(z)}</i>` : ` <i class="tr-miss">译中…</i>`) + `</span>`;
        }).join('')
      : '';

    const total = res.pos.matched.length + res.neg.matched.length;
    $('#parseStat').textContent =
      `识别 ${total} 个标签` +
      (res.neg.matched.length ? `（负面 ${res.neg.matched.length}）` : '') +
      (unk.length ? ` · 未收录 ${unk.length} 个` : '') +
      (meta ? ` · 很像预设「${meta.p.name}」` : '');
  }

  let lastParsed = null;

  function runParse(apply) {
    const text = $('#parseInput').value.trim();
    if (!text) { toast('先粘贴一段提示词'); return null; }
    const opts = {
      smart: $('#parseSmart').checked,
      fuzzy: $('#parseFuzzy').checked,
      wipe: $('#parseWipe').checked,
      addUnknown: $('#parseUnknown').checked
    };
    const res = analyzePrompt(text, opts);
    lastParsed = { res, opts };
    renderParsePreview(res);
    queueTr([...res.pos.unknown, ...res.neg.unknown]);
    $('#btnParseApply').disabled = !(res.pos.matched.length || res.neg.matched.length || res.pos.unknown.length || res.neg.unknown.length);
    if (apply) {
      const s = applyParsed(res, opts);
      closeModal('modalParse');
      const nTr = res.pos.unknown.length + res.neg.unknown.length;
      toast(`已还原 ${s.added} 个标签${s.chars ? '，含角色联动' : ''}` +
        `${s.custom ? `，新收录 ${s.custom} 个词` : ''}${nTr ? `，正在自动翻译 ${nTr} 个` : ''}`);
    }
    return res;
  }

  /* =====================================================================
     5.7 图片反推：把图片里藏着的生成参数挖出来
         ① ComfyUI / WebUI / NovelAI 出图时会把提示词写进 PNG tEXt、JPEG EXIF
         ② 没有元数据时，交给视觉模型看图猜标签
     ===================================================================== */

  const NUL = String.fromCharCode(0);
  const NUL_RE = new RegExp(NUL + '+$');
  let imgResult = null;      // { engine, text, res }
  let imgFileObj = null;

  function bytesToText(u8) {
    try { return new TextDecoder('utf-8').decode(u8); } catch (e) { /* 老浏览器 */ }
    let s = '';
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return s;
  }

  function utf16be(u8) {
    try { return new TextDecoder('utf-16be').decode(u8); } catch (e) { /* 兜底 */ }
    let s = '';
    for (let i = 0; i + 1 < u8.length; i += 2) s += String.fromCharCode((u8[i] << 8) | u8[i + 1]);
    return s;
  }

  function tidyText(s) {
    return String(s || '').replace(NUL_RE, '').trim();
  }

  /* ---------- PNG：tEXt / iTXt 文本块 ---------- */

  function pngRawChunks(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 8 || dv.getUint32(0) !== 0x89504e47) return null;
    const out = [];
    let off = 8;
    while (off + 8 <= buf.byteLength) {
      const len = dv.getUint32(off);
      const type = bytesToText(new Uint8Array(buf, off + 4, 4));
      const start = off + 8;
      const end = start + len;
      if (end > buf.byteLength) break;
      if (type === 'tEXt' || type === 'iTXt') out.push({ type: type, u8: new Uint8Array(buf, start, len) });
      if (type === 'IEND') break;
      off = end + 4;
    }
    return out;
  }

  function parsePngMeta(buf) {
    const chunks = pngRawChunks(buf);
    if (!chunks || !chunks.length) return null;
    const pairs = [];
    chunks.forEach(c => {
      const u8 = c.u8;
      const z = u8.indexOf(0);
      if (z <= 0) return;
      const key = bytesToText(u8.subarray(0, z));
      if (c.type === 'tEXt') {
        pairs.push({ key: key, val: bytesToText(u8.subarray(z + 1)) });
        return;
      }
      /* iTXt：keyword NUL flag NUL method NUL lang NUL translated NUL text */
      let p = z + 1;
      if (p + 2 > u8.length) return;
      const flag = u8[p];
      p += 2;
      for (let i = 0; i < 2; i++) {
        const n = u8.indexOf(0, p);
        if (n < 0) return;
        p = n + 1;
      }
      if (flag === 1) return;      // 压缩块，极少见，跳过
      pairs.push({ key: key, val: bytesToText(u8.subarray(p)) });
    });
    return pairs.length ? pairs : null;
  }

  /* ---------- JPEG / WebP：EXIF 里的 UserComment / ImageDescription ---------- */

  function exifText(u8) {
    if (u8.length > 8) {
      const head = bytesToText(u8.subarray(0, 8));
      if (head.indexOf('UNICODE') === 0) return tidyText(utf16be(u8.subarray(8)));
      if (head.indexOf('ASCII') === 0 || head.indexOf('JIS') === 0) return tidyText(bytesToText(u8.subarray(8)));
    }
    return tidyText(bytesToText(u8));
  }

  function readTiff(buf, base) {
    if (base + 8 > buf.byteLength) return null;
    const dv = new DataView(buf);
    const bo = bytesToText(new Uint8Array(buf, base, 2));
    const le = bo === 'II';
    const u16 = o => dv.getUint16(o, le);
    const u32 = o => dv.getUint32(o, le);
    if (u16(base) !== 0x002a) return null;
    const ifd = base + u32(base + 4);
    if (ifd + 2 > buf.byteLength) return null;
    const n = u16(ifd);
    const cells = {};
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (e + 12 > buf.byteLength) break;
      const tag = u16(e);
      const type = u16(e + 2);
      const cnt = u32(e + 4);
      if (tag !== 0x9286 && tag !== 0x010e) continue;
      const size = (type === 2 || type === 7) ? cnt : 0;
      if (!size) continue;
      const p = size <= 4 ? e + 8 : base + u32(e + 8);
      if (p + size > buf.byteLength) continue;
      cells[tag] = exifText(new Uint8Array(buf, p, size));
    }
    const text = cells[0x9286] || cells[0x010e] || '';
    return text ? { engine: 'EXIF', text: text } : null;
  }

  function readJpegExif(buf) {
    const dv = new DataView(buf);
    if (dv.getUint16(0) !== 0xffd8) return null;
    let off = 2;
    while (off + 4 <= buf.byteLength) {
      if (dv.getUint8(off) !== 0xff) { off++; continue; }
      const marker = dv.getUint8(off + 1);
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { off += 2; continue; }
      if (marker === 0xda) break;
      const len = dv.getUint16(off + 2);
      if (marker === 0xe1 && off + 8 < buf.byteLength) {
        const head = bytesToText(new Uint8Array(buf, off + 4, 4));
        if (head === 'Exif') {
          const r = readTiff(buf, off + 10);
          if (r) return r;
        }
      }
      off += 2 + len;
    }
    return null;
  }

  function readWebpExif(buf) {
    if (bytesToText(new Uint8Array(buf, 0, 4)) !== 'RIFF') return null;
    const dv = new DataView(buf);
    let off = 12;
    while (off + 8 <= buf.byteLength) {
      const four = bytesToText(new Uint8Array(buf, off, 4));
      const size = dv.getUint32(off + 4, true);
      if (four === 'EXIF') {
        let p = off + 8;
        if (p + 6 <= buf.byteLength && bytesToText(new Uint8Array(buf, p, 4)) === 'Exif') p += 6;
        return readTiff(buf, p);
      }
      off += 8 + size + (size % 2);
    }
    return null;
  }

  /* ---------- 把元数据翻译成提示词 ---------- */

  /* ComfyUI 的 prompt 是 API 格式 JSON：顺着 KSampler 的 positive/negative 连线找文本。
     连线可能穿过一串「透明」节点（PreviewAny / PrimitiveNode / Reroute…），所以逐层往下走。 */
  const SIDE_KEYS = ['text', 'prompt', 'value', 'string', 'on_false', 'on_true', 'source',
    'conditioning', 'positive', 'negative', 'text_g', 'text_l', 'text_positive', 'text_negative'];

  function sideText(json, v, which, depth) {
    if (depth > 12 || v === null || v === undefined) return '';
    if (typeof v === 'string') return v;
    if (!Array.isArray(v) || !v.length) return '';
    const node = json[String(v[0])];
    if (!node) return '';
    const inp = node.inputs || {};

    /* 同一个节点同时给出正负两路文本（TextEncodeQwenImage21 这一类） */
    if (inp.prompt !== undefined || inp.negative_prompt !== undefined) {
      let own;
      if (which === 'negative') own = inp.negative_prompt !== undefined ? inp.negative_prompt : inp.prompt;
      else own = inp.prompt !== undefined ? inp.prompt : inp.negative_prompt;
      return sideText(json, own, which, depth + 1);
    }

    for (let i = 0; i < SIDE_KEYS.length; i++) {
      const k = SIDE_KEYS[i];
      if (inp[k] === undefined) continue;
      /* positive / negative 这个键只在对应侧用，避免读到对面的文本 */
      if (k === 'positive' && which === 'negative') continue;
      if (k === 'negative' && which !== 'negative') continue;
      const one = sideText(json, inp[k], which, depth + 1);
      if (tidyText(one)) return one;
    }
    return '';
  }

  function comfyFromJson(str) {
    let j;
    try { j = JSON.parse(str); } catch (e) { return null; }
    if (!j || typeof j !== 'object') return null;
    let sampler = null;
    Object.keys(j).forEach(k => {
      const n = j[k] || {};
      if (sampler) return;
      if (/sampler/i.test(String(n.class_type || '')) && n.inputs) sampler = n;
    });
    let pos = '';
    let neg = '';
    if (sampler) {
      pos = sideText(j, sampler.inputs.positive, 'positive', 0) || '';
      neg = sideText(j, sampler.inputs.negative, 'negative', 0) || '';
    }
    if (!tidyText(pos)) {
      /* 连线太绕（开关节点、文本生成节点）时退一步：把所有像提示词的字符串捞出来，长的当正向 */
      const seen = {};
      const texts = [];
      Object.keys(j).forEach(k => {
        const n = j[k] || {};
        const inp = n.inputs || {};
        Object.keys(inp).forEach(kk => {
          const v = inp[kk];
          if (typeof v !== 'string' || v.length < 6) return;
          if (/(^|_)(name|prefix|image|images|format|scheduler|system_prompt|type|device)$/i.test(kk)) return;
          if (/\.(safetensors|ckpt|png|jpe?g|webp|pt|bin)$/i.test(v)) return;
          if (seen[v]) return;
          seen[v] = 1;
          texts.push(v);
        });
      });
      texts.sort((a, b) => b.length - a.length);
      if (texts.length) {
        pos = texts[0];
        /* 剩下那些里只认明显是负面词的，别把别的字符串当负面 */
        neg = texts.slice(1).find(t => /lowres|worst quality|bad anatomy|bad hands|watermark|nsfw|blurry/i.test(t)) || '';
      }
    }
    if (!tidyText(pos)) return null;
    return {
      engine: 'ComfyUI 元数据',
      text: pos + (tidyText(neg) ? '\nNegative prompt: ' + neg : '')
    };
  }

  function metaFromPairs(pairs) {
    const map = {};
    pairs.forEach(p => { map[String(p.key || '').toLowerCase()] = String(p.val || ''); });

    const comfy = map['prompt'];
    if (comfy && comfy.charAt(0) === '{') {
      const r = comfyFromJson(comfy);
      if (r) return r;
    }

    const comment = map['comment'];
    if (comment && comment.charAt(0) === '{') {
      try {
        const j = JSON.parse(comment);
        if (j && j.prompt) {
          return {
            engine: 'NovelAI 元数据',
            text: j.prompt + (j.negative_prompt ? '\nNegative prompt: ' + j.negative_prompt : '')
          };
        }
      } catch (e) { /* 不是 JSON 就继续往下 */ }
    }

    const params = map['parameters'] || map['sd-metadata'];
    if (params && tidyText(params)) return { engine: 'WebUI 元数据', text: params };

    return null;
  }

  function readImageMeta(buf) {
    if (buf.byteLength < 12) return null;
    const dv = new DataView(buf);
    if (dv.getUint32(0) === 0x89504e47) {
      const pairs = parsePngMeta(buf);
      return pairs ? metaFromPairs(pairs) : null;
    }
    if (dv.getUint16(0) === 0xffd8) return readJpegExif(buf);
    if (bytesToText(new Uint8Array(buf, 0, 4)) === 'RIFF') return readWebpExif(buf);
    return null;
  }

  /* ---------- 底模 / LoRA / 采样参数 ----------
     ① WebUI（A1111 / Forge / Fooocus）把参数写在末尾那行 "Steps: …, Model: …"
     ② ComfyUI 的 API JSON 走 CheckpointLoader / LoraLoader 节点
     ③ ComfyUI 的 UI workflow JSON 走 nodes[].widgets_values
     ④ NovelAI 走 Comment JSON 里的 model 字段
     全都有则合并：同一个底模只留一条，LoRA 按名字去重并按权重排序。 */

  const LORA_TAG_RE = /<(lora|lyco|loha|hypernet):([^:>]+?)(?::([-\d.]+))?(?::([-\d.]+))?>/gi;

  const MODEL_FAMILIES = [
    [/pony|pny| autismmix/i, 'Pony 系（SDXL，需要 score_9 那套正面词）'],
    [/illustrious|noobai|noob-?ai|\bwai[-\s_]|ani-?illustrious/i, 'Illustrious / NoobAI 系（SDXL 动漫，纯标签式）'],
    [/animagine|anything|abyssorange|meina|counterfeit|aam|dapano|andromeda|dreamshaper|anime ?(?:style|mix)|cuteyukimix|nailong/i, 'SD1.5 动漫模型'],
    [/realistic|photo|chilloutmix|majicmix|epicrealism|juggernaut|cyberrealistic|ultrareal|chillmix|mixin|perfectdeliberate|realvis|leosam|dreamshaperxl|wildcardx|haders ?xl/i, '写实系底模'],
    [/flux/i, 'FLUX'],
    [/sd3|sd_?3|stable.?diffusion.?3/i, 'SD3 / SD3.5'],
    [/sdxl|xl[_-]?1\.0|pony|illustrious|noob/i, 'SDXL'],
    [/nai|novelai|diffusion-?3|diffusion-?4/i, 'NovelAI 官方模型'],
    [/v1-?5|sd-?1\.?5|sd15|1\.5/i, 'SD1.5 官方底模'],
    [/v2-?1|sd-?2\.?1|768-v/i, 'SD2.1 官方底模']
  ];

  function trimExt(s) {
    return String(s || '').replace(/^[\s"']+|[\s"']+$/g, '').replace(/\.(safetensors|ckpt|pt|pth|bin|gguf|onnx)$/i, '');
  }

  function modelFamily(name) {
    const s = String(name || '');
    for (let i = 0; i < MODEL_FAMILIES.length; i++) {
      if (MODEL_FAMILIES[i][0].test(s)) return MODEL_FAMILIES[i][1];
    }
    return '';
  }

  function newGenInfo() {
    return { base: [], loras: [], vae: '', hash: '', hashes: [], settings: [], engine: '', note: '' };
  }

  function pushBase(info, name, tag, guessed) {
    const n = trimExt(name);
    if (!n) return;
    if (info.base.some(b => b.name.toLowerCase() === n.toLowerCase())) return;
    info.base.push({ name: n, tag: tag || '', guessed: !!guessed });
  }

  function pushLora(info, name, weight, hash, guessed) {
    const n = trimExt(name);
    if (!n) return;
    const hit = info.loras.find(l => l.name.toLowerCase() === n.toLowerCase());
    if (hit) {
      if (weight !== undefined && weight !== null && weight !== '') hit.weight = weight;
      if (hash) hit.hash = hash;
      return;
    }
    info.loras.push({ name: n, weight: weight === 0 || weight ? String(weight) : '', hash: hash || '', guessed: !!guessed });
  }

  function pushSetting(info, k, v) {
    if (v === undefined || v === null || v === '') return;
    const s = String(v).trim();
    if (!s) return;
    if (info.settings.some(x => x.k === k)) {
      info.settings = info.settings.map(x => (x.k === k ? { k: k, v: s } : x));
      return;
    }
    info.settings.push({ k: k, v: s });
  }

  function safeJson(str) {
    try { return JSON.parse(str); } catch (e) { return null; }
  }

  /* A1111 的参数行：Key: value, Key: "value, with comma", … */
  function splitParams(line) {
    const out = {};
    const s = String(line || '');
    let i = 0;
    while (i < s.length) {
      const j = s.indexOf(':', i);
      if (j < 0) break;
      const key = s.slice(i, j).replace(/^[,\s]+/, '').trim();
      i = j + 1;
      while (s[i] === ' ') i++;
      let val = '';
      if (s[i] === '"') {
        i++;
        while (i < s.length && s[i] !== '"') { val += s[i]; i++; }
        i++;
        while (s[i] === ' ') i++;
        if (s[i] === ',') i++;
      } else {
        let k = s.indexOf(',', i);
        if (k < 0) k = s.length;
        val = s.slice(i, k).trim();
        i = k + 1;
      }
      if (key) out[key.toLowerCase()] = val;
    }
    return out;
  }

  function findParamLine(text) {
    const lines = String(text || '').split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      if (/(^|,\s*)(steps|sampler|cfg scale|model|seed|size)\s*:/i.test(l)) return l;
    }
    return '';
  }

  function collectLoraTags(text, info) {
    let m;
    LORA_TAG_RE.lastIndex = 0;
    while ((m = LORA_TAG_RE.exec(String(text || ''))) !== null) {
      const w = m[4] !== undefined ? m[4] : m[3];
      pushLora(info, m[2], w);
    }
  }

  function parseWebuiText(text, info) {
    collectLoraTags(text, info);
    const p = splitParams(findParamLine(text));
    if (!Object.keys(p).length) return false;
    if (p['model'] || p['modelname']) pushBase(info, p['model'] || p['modelname']);
    if (p['model hash'] || p['modelhash']) {
      info.hash = p['model hash'] || p['modelhash'];
      info.hashes.push({ name: p['model'] || '', hash: info.hash });
    }
    if (p['vae']) info.vae = trimExt(p['vae']);
    pushSetting(info, '采样器', p['sampler']);
    pushSetting(info, '调度器', p['schedule type'] || p['scheduler']);
    pushSetting(info, '步数', p['steps']);
    pushSetting(info, 'CFG', p['cfg scale']);
    pushSetting(info, '种子', p['seed']);
    pushSetting(info, '尺寸', p['size']);
    pushSetting(info, 'Clip skip', p['clip skip']);
    pushSetting(info, '降噪', p['denoising strength']);
    pushSetting(info, '版本', p['version']);
    if (p['lora hashes']) {
      String(p['lora hashes']).split(/,\s*/).forEach(pair => {
        const k = pair.lastIndexOf(':');
        if (k < 0) return;
        const nm = pair.slice(0, k).trim();
        const hs = pair.slice(k + 1).trim();
        if (nm) pushLora(info, nm, '', hs);
      });
    }
    info.engine = info.engine || 'WebUI 元数据';
    return true;
  }

  /* ComfyUI：API 格式 JSON（prompt chunk） */
  function parseComfyApi(j, info) {
    const nodes = j && typeof j === 'object' ? j : {};
    Object.keys(nodes).forEach(k => {
      const n = nodes[k] || {};
      const type = String(n.class_type || '');
      const inp = n.inputs || {};
      const pick = (arr) => {
        for (let i = 0; i < arr.length; i++) {
          const v = inp[arr[i]];
          if (typeof v === 'string' && v) return v;
        }
        return '';
      };
      /* 底模：CheckpointLoader / UNETLoader / ModelHubLoader / 各种自定义 loader */
      if (/checkpoint|unet|diffusion.?model|gguf|modelhubloader|modelloader/i.test(type)) {
        pushBase(info, pick(['ckpt_name', 'unet_name', 'model_name', 'model', 'ckpt', 'gguf_name']));
        const cv = pick(['vae_name']);
        if (cv && !info.vae) info.vae = trimExt(cv);
        const cn = pick(['clip_name', 'text_encoder']);
        if (cn) pushSetting(info, 'CLIP', trimExt(cn));
        const ct = pick(['clip_type', 'type']);
        if (ct && /^[a-z_]+$/i.test(ct)) pushSetting(info, 'CLIP type', ct);
      }
      /* LoRA：单层 LoraLoader + 多层栈（ModelHubLoraStack / LoraStack / lora_1..N） */
      const stackKeys = Object.keys(inp).filter(k => /^lora_\d+$/.test(k));
      if (stackKeys.length) {
        stackKeys.forEach(k => {
          const n = String(inp[k] || '');
          if (!n || n === '(无)' || /^none$/i.test(n)) return;
          const idx = k.split('_')[1];
          const w = inp['strength_' + idx] !== undefined ? inp['strength_' + idx] : inp['weight_' + idx];
          pushLora(info, n, w);
        });
        const tm = inp.trigger_mode;
        if (tm) pushSetting(info, 'LoRA 触发词', String(tm));
      } else if (/lora/i.test(type)) {
        pushLora(info, pick(['lora_name', 'lora', 'name']),
          inp.strength_model !== undefined ? inp.strength_model : (inp.strength !== undefined ? inp.strength : inp.weight));
      }
      if (/vae/i.test(type) && !/lora/i.test(type)) {
        const v = pick(['vae_name', 'vae']);
        if (v && !info.vae) info.vae = trimExt(v);
      }
      if (/sampler/i.test(type)) {
        pushSetting(info, '采样器', pick(['sampler_name']));
        pushSetting(info, '调度器', pick(['scheduler']));
        pushSetting(info, '步数', inp.steps);
        pushSetting(info, 'CFG', inp.cfg);
        pushSetting(info, '种子', inp.seed !== undefined ? inp.seed : inp.noise_seed);
        if (inp.width && inp.height) pushSetting(info, '尺寸', inp.width + 'x' + inp.height);
        if (inp.denoise !== undefined) pushSetting(info, '降噪', inp.denoise);
      }
      if (/cliptextencode|lora|text/i.test(type)) return;
    });
    if (info.base.length || info.loras.length) info.engine = info.engine || 'ComfyUI 元数据';
    return info.base.length || info.loras.length;
  }

  /* ComfyUI：UI 格式 workflow JSON（workflow chunk） */
  function parseComfyUi(j, info) {
    const nodes = (j && j.nodes) || [];
    nodes.forEach(n => {
      const type = String(n.type || '');
      const w = n.widgets_values;
      if (!Array.isArray(w)) return;
      if (/CheckpointLoader|UNETLoader|UnetLoader|DiffusionModelLoader|GGUF/i.test(type)) {
        pushBase(info, w[0]);
      }
      if (/^LoraLoader/i.test(type)) {
        pushLora(info, w[0], w[1]);
      }
      if (/VAELoader/i.test(type)) {
        if (w[0] && !info.vae) info.vae = trimExt(w[0]);
      }
      if (/KSampler|SamplerCustom/i.test(type)) {
        pushSetting(info, '步数', w[2]);
        pushSetting(info, 'CFG', w[3]);
        pushSetting(info, '采样器', w[4]);
        pushSetting(info, '调度器', w[5]);
        pushSetting(info, '种子', w[0]);
      }
    });
    if (info.base.length || info.loras.length) info.engine = info.engine || 'ComfyUI 工作流';
    return info.base.length || info.loras.length;
  }

  /* NovelAI：Comment JSON */
  function parseNaiMeta(j, info) {
    if (!j || typeof j !== 'object') return false;
    if (j.model) {
      const m = String(j.model);
      const nice = /nai-diffusion-3/.test(m) ? 'NovelAI Diffusion V3'
        : /nai-diffusion-4/.test(m) ? 'NovelAI Diffusion V4'
          : /nai-diffusion-furry/.test(m) ? 'NovelAI Diffusion Furry'
            : /nai-diffusion/.test(m) ? 'NovelAI Diffusion V2'
              : m;
      info.base.push({ name: nice, tag: 'NovelAI 官方模型', guessed: false, raw: m });
    }
    pushSetting(info, '采样器', j.sampler);
    pushSetting(info, '调度器', j.noise_schedule);
    pushSetting(info, '步数', j.steps);
    pushSetting(info, 'CFG', j.scale);
    pushSetting(info, '种子', j.seed);
    pushSetting(info, '尺寸', j.width && j.height ? j.width + 'x' + j.height : '');
    if (j.uc !== undefined) pushSetting(info, 'uc', '有');
    info.engine = info.engine || 'NovelAI 元数据';
    return !!j.model;
  }

  /* InvokeAI：sd-metadata */
  function parseInvokeMeta(j, info) {
    if (!j || typeof j !== 'object') return false;
    const img = j.image || {};
    const w = img.model_weights || j.model_weights || '';
    if (w) pushBase(info, w);
    const mh = img.model_hash || j.model_hash;
    if (mh) { info.hash = mh; info.hashes.push({ name: w, hash: mh }); }
    pushSetting(info, '步数', img.steps);
    pushSetting(info, 'CFG', img.cfg_scale);
    pushSetting(info, '采样器', img.scheduler);
    pushSetting(info, '种子', img.seed);
    info.engine = info.engine || 'InvokeAI 元数据';
    return !!(w || mh);
  }

  function imageGenInfo(buf) {
    const info = newGenInfo();
    const dv = new DataView(buf);
    try {
      if (buf.byteLength >= 8 && dv.getUint32(0) === 0x89504e47) {
        const pairs = parsePngMeta(buf) || [];
        const map = {};
        pairs.forEach(p => { map[String(p.key || '').toLowerCase()] = String(p.val || ''); });
        if (map['parameters']) parseWebuiText(map['parameters'], info);
        if (map['sd-metadata']) {
          const j = safeJson(map['sd-metadata']);
          if (j) parseInvokeMeta(j, info);
        }
        if (map['prompt'] && map['prompt'].charAt(0) === '{') {
          const j = safeJson(map['prompt']);
          if (j) parseComfyApi(j, info);
        }
        if (map['workflow'] && map['workflow'].charAt(0) === '{') {
          const j = safeJson(map['workflow']);
          if (j) parseComfyUi(j, info);
        }
        if (map['comment']) {
          const j = safeJson(map['comment']);
          if (j) parseNaiMeta(j, info);
        }
        if (map['software'] && !info.engine) info.note = trimExt(map['software']);
      } else {
        const ex = (function () {
          try { return readImageMeta(buf); } catch (e) { return null; }
        })();
        if (ex && ex.text) parseWebuiText(ex.text, info);
        if (ex && ex.engine && !info.engine) info.engine = ex.engine;
      }
    } catch (e) { /* 元数据千奇百怪，读崩了就当没有 */ }
    /* 底模未知时用 hash 兜一下 */
    return info;
  }

  /* Civitai 查证链接：有 hash 走 by-hash（AutoV2 前 10 位），否则按名字搜 */
  function civitaiHashUrl(hash) {
    return 'https://civitai.com/api/v1/model-versions/by-hash/' + encodeURIComponent(String(hash).trim());
  }
  function civitaiSearchUrl(name) {
    return 'https://civitai.com/search/models?query=' + encodeURIComponent(String(name).trim());
  }

  function genInfoText(info) {
    const lines = [];
    lines.push('底模：' + (info.base.length ? info.base.map(b => b.name).join(' / ') : '未识别'));
    if (info.hash) lines.push('底模 Hash：' + info.hash);
    lines.push('LoRA：' + (info.loras.length
      ? info.loras.map(l => l.name + (l.weight ? '(' + l.weight + ')' : '')).join(' / ')
      : '无'));
    if (info.vae) lines.push('VAE：' + info.vae);
    if (info.settings.length) lines.push(info.settings.map(s => s.k + ' ' + s.v).join(' · '));
    return lines.join('\n');
  }

  function renderGenInfo(info) {
    const box = $('#imgModelBox');
    if (!box) return;
    const has = info && (info.base.length || info.loras.length || info.vae || info.hash || info.settings.length);
    if (!has) { box.hidden = true; return; }
    box.hidden = false;
    $('#imgModelFrom').textContent = info.engine || (info.note ? '文件信息：' + info.note : '');

    /* 底模 */
    const baseEl = $('#imgBaseModel');
    if (info.base.length) {
      baseEl.innerHTML = info.base.map(b => {
        const fam = b.tag || modelFamily(b.name);
        return '<span class="im-tag base">' + esc(b.name) + (b.guessed ? '<em>推测</em>' : '') + '</span>' +
          (fam ? '<span class="im-tag">' + esc(fam) + '</span>' : '');
      }).join(' ') + (info.hash
        ? ' <a class="im-link" data-civitai-hash="' + esc(info.hash) + '">用 hash 查 Civitai</a>'
        : ' <a class="im-link" data-civitai-name="' + esc(info.base[0].name) + '">按名字搜 Civitai</a>');
    } else if (info.hash) {
      baseEl.innerHTML = '<span class="im-none">只有 hash：</span><code>' + esc(info.hash) + '</code> ' +
        '<a class="im-link" data-civitai-hash="' + esc(info.hash) + '">查 Civitai</a>';
    } else {
      baseEl.innerHTML = '<span class="im-none">未识别（图里没写底模，或写在不支持的字段里）</span>';
    }

    /* LoRA */
    const loraEl = $('#imgLoraList');
    if (info.loras.length) {
      loraEl.innerHTML = info.loras.map(l =>
        '<span class="im-tag" title="点右边的放大镜去 Civitai 找同款">' + esc(l.name) +
        (l.weight ? '<em>×' + esc(l.weight) + '</em>' : '') +
        '</span><a class="im-link" data-civitai-name="' + esc(l.name) + '">🔍</a> '
      ).join('');
    } else {
      loraEl.innerHTML = '<span class="im-none">没发现 LoRA 标签（&lt;lora:名字:权重&gt;）</span>';
    }

    /* VAE */
    $('#imgVae').innerHTML = info.vae ? '<code>' + esc(info.vae) + '</code>' : '<span class="im-none">—</span>';

    /* 采样参数 */
    $('#imgSampler').innerHTML = info.settings.length
      ? info.settings.map(s => '<span class="im-tag">' + esc(s.k) + ' <em>' + esc(s.v) + '</em></span>').join(' ')
      : '<span class="im-none">—</span>';

    /* 查证入口 */
    const lu = [];
    if (info.hash) lu.push('<a class="im-link" data-civitai-hash="' + esc(info.hash) + '">底模 hash 反查</a>');
    info.base.forEach(b => { if (b.raw) return; lu.push('<a class="im-link" data-civitai-name="' + esc(b.name) + '">搜底模</a>'); });
    info.loras.slice(0, 6).forEach(l => lu.push('<a class="im-link" data-civitai-name="' + esc(l.name) + '">搜 ' + esc(l.name) + '</a>'));
    $('#imgLookup').innerHTML = lu.length ? lu.join(' · ') : '<span class="im-none">没有可用于查证的字段</span>';

    const copyBtn = $('#btnImgCopyModel');
    if (copyBtn) copyBtn.disabled = false;
  }

  /* ---------- 视觉模型兜底 ---------- */

  const VISION_SYS = [
    '你是动漫/游戏插图的反向工程器：既要还原提示词，也要判断这张图大概是哪类底模和 LoRA 画出来的。',
    '输出严格 JSON：{"positive":["..."],"negative":["..."],"texts":["..."],"base_model":"底模名或空",',
    '"model_family":"SD1.5动漫 / SDXL动漫 / Illustrious / NoobAI / Pony / 写实SDXL / FLUX / NovelAI / 未知",',
    '"loras":["可能用到的 LoRA 或画风关键词"],"reply":"一句中文说明"}',
    'positive 8~16 条，按 人数/角色/头发/眼睛/表情/服装/姿势/镜头/场景/光影 覆盖；',
    'texts 放 0~3 条自然英文短句，补足标签说不清的细节（例如双手比耶的具体样子）；',
    'base_model 只在画风特征非常典型时才写具体名字，拿不准就留空；',
    'loras 最多 3 条，例如 "角色 LoRA: 某个角色的立绘"、"画风 LoRA: 厚涂/赛璐璐"；',
    '不要输出权重、不要括号、不要中文标签。'
  ];

  function axiosJson(text) {
    let s = String(text || '').trim();
    const fence = s.indexOf('```');
    if (fence >= 0) {
      s = s.slice(fence + 3);
      if (s.charAt(0) === 'j' || s.charAt(0) === 'J') s = s.slice(4);
      const end = s.indexOf('```');
      if (end >= 0) s = s.slice(0, end);
    }
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a < 0 || b < a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
  }

  function downscaleImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1024;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        const scale = Math.min(1, max / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        try { resolve(cv.toDataURL('image/jpeg', 0.86)); }
        catch (e) { reject(new Error('这张图读不出来（可能不是图片文件）')); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('这张图打不开（格式不支持或已损坏）')); };
      img.src = url;
    });
  }

  async function visionInterrogate(dataUrl) {
    if (!aiCfg.key) {
      throw new Error('这张图里没有生成参数。要看图反推，得先在「AI 选词」里填 API Key 和视觉模型（例如 gpt-4o-mini）。');
    }
    const base = aiBaseUrl();
    const resp = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + aiCfg.key },
      body: JSON.stringify({
        model: aiCfg.model || 'deepseek-chat',
        messages: [
          { role: 'system', content: VISION_SYS },
          { role: 'user', content: [
            { type: 'text', text: '反推这张图用了什么提示词。' },
            { type: 'image_url', image_url: { url: dataUrl } }
          ] }
        ],
        temperature: 0.3,
        max_tokens: 900
      })
    });
    const raw = await resp.text();
    if (!resp.ok) {
      let detail = raw;
      try { detail = JSON.parse(raw).error.message || raw; } catch (e) { /* 原样 */ }
      const m = String(detail).slice(0, 200);
      if (/image|vision|multimodal|does not support/i.test(m)) {
        throw new Error('当前模型不支持看图：' + m + '\n换一个视觉模型（gpt-4o-mini / qwen-vl-max 之类）再试。');
      }
      throw new Error('视觉模型返回 HTTP ' + resp.status + '：' + m);
    }
    let content = '';
    try { content = JSON.parse(raw).choices[0].message.content || ''; } catch (e) { /* 忽略 */ }
    const j = axiosJson(content);
    if (!j) throw new Error('视觉模型没有返回可解析的 JSON，再试一次或换个模型。');
    const pos = (j.positive || j.tags || []).map(String).filter(Boolean);
    const neg = (j.negative || []).map(String).filter(Boolean);
    const texts = (j.texts || []).map(String).filter(Boolean);
    if (!pos.length && !texts.length) throw new Error('视觉模型没认出内容，换张清楚的图试试。');
    const lines = pos.slice();
    if (texts.length) lines.push(texts.join(', '));
    return {
      engine: '视觉模型（' + (aiCfg.model || 'deepseek-chat') + '）',
      text: lines.join(', ') + (neg.length ? '\nNegative prompt: ' + neg.join(', ') : ''),
      base: String(j.base_model || '').trim(),
      family: String(j.model_family || '').trim(),
      loras: (j.loras || []).map(String).map(s => s.trim()).filter(Boolean).slice(0, 3)
    };
  }

  /* ---------- 主流程 ---------- */

  function renderImgResult(res, engine, text) {
    const n = res.pos.matched.length;
    const nn = res.neg.matched.length;
    const un = res.pos.unknown.length + res.neg.unknown.length;
    $('#imgStat').textContent = '来源：' + engine + ' · 命中 ' + n + ' 个标签' +
      (nn ? '（负向 ' + nn + '）' : '') + (un ? ' · 未收录 ' + un + ' 个词' : '');
    const chips = [];
    res.pos.matched.forEach(it => {
      chips.push('<span class="pchip">' + esc(it.en) + '<span class="zh">(' + esc(it.zh || '') + ')</span></span>');
    });
    res.neg.matched.forEach(it => {
      chips.push('<span class="pchip neg">' + esc(it.en) + '<span class="zh">(负面)</span></span>');
    });
    if (!chips.length) chips.push('<span class="muted">没识别出库里的标签，原文见下方「读到的原始提示词」</span>');
    $('#imgChips').innerHTML = chips.join('');
    $('#imgRaw').textContent = text || '';
    $('#imgRawBox').hidden = !text;
    $('#btnImgApply').disabled = !(n || nn || un);
  }

  function resetImg() {
    imgResult = null;
    imgFileObj = null;
    $('#imgStatus').textContent = '等待图片…';
    $('#imgStat').textContent = '';
    $('#imgChips').innerHTML = '';
    $('#imgRawBox').hidden = true;
    $('#imgPreview').hidden = true;
    $('#imgPreview').removeAttribute('src');
    $('#btnImgApply').disabled = true;
    const mb = $('#imgModelBox');
    if (mb) mb.hidden = true;
    const cb = $('#btnImgCopyModel');
    if (cb) cb.disabled = true;
  }

  async function handleImage(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) {
      $('#imgStatus').textContent = '这不是图片文件。';
      return;
    }
    imgFileObj = file;
    imgResult = null;
    $('#btnImgApply').disabled = true;
    $('#imgPreview').src = URL.createObjectURL(file);
    $('#imgPreview').hidden = false;
    $('#imgStatus').textContent = '读取 ' + (file.name || '图片') + '（' + Math.round(file.size / 1024) + ' KB）…';
    $('#imgStat').textContent = '';
    $('#imgChips').innerHTML = '';

    try {
      const buf = await file.arrayBuffer();
      let meta = null;
      try { meta = readImageMeta(buf); } catch (e) { meta = null; }
      let info = null;
      try { info = imageGenInfo(buf); } catch (e) { info = null; }
      if (!info) info = newGenInfo();

      let engine = '';
      let text = '';
      if (meta && tidyText(meta.text)) {
        engine = meta.engine;
        text = meta.text;
        $('#imgStatus').textContent = '已从文件里读到生成参数（' + engine + '），是原样，不是猜的。';
      } else if ($('#imgModel') && $('#imgModel').checked) {
        $('#imgStatus').textContent = '这张图没带生成参数，正在交给视觉模型看图反推…';
        const dataUrl = await downscaleImage(file);
        const r = await visionInterrogate(dataUrl);
        engine = r.engine;
        text = r.text;
        /* 视觉模型的判断只作为“推测”补进底模卡片，标清来源 */
        if (r.base) pushBase(info, r.base, r.family, true);
        else if (r.family && r.family !== '未知') info.note = info.note || ('画风推测：' + r.family);
        (r.loras || []).forEach(n => pushLora(info, n, '', true));
        if (!info.engine) info.engine = '视觉模型推测（不是文件元数据）';
        $('#imgStatus').textContent = '已用视觉模型反推（有推测成分，建议对照原图微调）。';
      } else {
        $('#imgStatus').textContent = '这张图没带生成参数（可能是截图或压缩过），勾选「用视觉模型反推」再试。';
        renderGenInfo(info);
        return;
      }

      const res = analyzePrompt(text, { smart: true, fuzzy: true });
      imgResult = { engine: engine, text: text, res: res, info: info };
      renderGenInfo(info);
      renderImgResult(res, engine, text);
    } catch (err) {
      $('#imgStatus').textContent = String((err && err.message) || err);
    }
  }

  function applyImg() {
    if (!imgResult) return;
    const s = applyParsed(imgResult.res, {
      wipe: $('#imgWipe').checked,
      addUnknown: $('#imgApplyUnknown').checked
    });
    closeModal('modalImg');
    toast('已还原 ' + s.added + ' 个标签' + (s.chars ? '，含角色联动' : '') +
      (s.custom ? '，新收录 ' + s.custom + ' 个词' : ''));
  }

  /* 测试钩子：无浏览器时直接调这些函数 */
  try {
    if (typeof window !== 'undefined') {
      window.__PG_IMG__ = {
        readImageMeta: readImageMeta, comfyFromJson: comfyFromJson,
        handleImage: handleImage, applyImg: applyImg, resetImg: resetImg,
        imageGenInfo: imageGenInfo, genInfoText: genInfoText, renderGenInfo: renderGenInfo,
        modelFamily: modelFamily
      };
    }
  } catch (e) { /* ignore */ }

  /* =====================================================================
     5.8 AI 选词：默认浏览器直连模型接口（无需本地服务）
         接口填成 http://127.0.0.1:8787 这类本机地址时，改走 server.mjs
     ===================================================================== */

  const AI_CFG_KEY = 'pg_ai_cfg_v2';
  const AI_CFG_KEY_OLD = 'pg_ai_cfg_v1';
  const AI_DEFAULT_BASE = 'https://api.deepseek.com';
  const aiCfg = { base: '', model: 'deepseek-chat', visionModel: '', key: '', online: true };
  let aiMsgs = [];        // 对话历史 {role, content}
  let aiLast = null;      // 最近一次选词结果 {positive:[{en,zh}], negative:[...]}
  let aiBusy = false;

  function loadAiCfg() {
    try {
      let d = JSON.parse(localStorage.getItem(AI_CFG_KEY) || 'null');
      if (!d) {
        /* 老版本默认把接口指到本地服务，直接搬过来会让新用户一上来就 Failed to fetch，
           所以只保留模型名和 Key，接口地址重新决定 */
        const old = JSON.parse(localStorage.getItem(AI_CFG_KEY_OLD) || 'null');
        if (old) d = { model: old.model, key: old.key, base: '' };
      }
      if (!d) return;
      if (d.base) aiCfg.base = String(d.base).replace(/\/+$/, '');
      if (d.model) aiCfg.model = String(d.model);
      if (d.visionModel) aiCfg.visionModel = String(d.visionModel);
      if (d.key) aiCfg.key = String(d.key);
      if (d.online === false) aiCfg.online = false;
    } catch (e) { /* ignore */ }
  }

  /* 填的是本机服务地址就走 server.mjs，否则浏览器直连模型 */
  function aiIsServer() {
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?/i.test(aiCfg.base || '');
  }

  function aiBaseUrl() {
    return (aiCfg.base || AI_DEFAULT_BASE).replace(/\/+$/, '');
  }

  function saveAiCfg() {
    try { localStorage.setItem(AI_CFG_KEY, JSON.stringify(aiCfg)); } catch (e) { /* ignore */ }
  }

  /* ------------------- token 统计 ------------------- */
  const USAGE_KEY = 'pg_token_usage_v1';

  function todayKey() {
    const d = new Date();
    const p2 = n => (n < 10 ? '0' + n : String(n));
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }

  function emptyUsage() {
    return { date: todayKey(), total: 0, prompt: 0, completion: 0, calls: 0 };
  }

  function loadUsage() {
    try {
      const d = JSON.parse(localStorage.getItem(USAGE_KEY) || 'null');
      /* 跨天自动清零：只保留「今天」的那一份 */
      if (d && d.date === todayKey()) {
        return {
          date: d.date,
          total: Number(d.total) || 0,
          prompt: Number(d.prompt) || 0,
          completion: Number(d.completion) || 0,
          calls: Number(d.calls) || 0
        };
      }
    } catch (e) { /* ignore */ }
    return emptyUsage();
  }

  let usageToday = loadUsage();

  function saveUsage() {
    try { localStorage.setItem(USAGE_KEY, JSON.stringify(usageToday)); } catch (e) { /* ignore */ }
  }

  function addUsage(u) {
    const total = Number(u && u.total) || 0;
    if (!total) return;
    if (usageToday.date !== todayKey()) usageToday = emptyUsage();
    usageToday.total += total;
    usageToday.prompt += Number(u.prompt) || 0;
    usageToday.completion += Number(u.completion) || 0;
    usageToday.calls += 1;
    saveUsage();
    renderUsage(u);
  }

  function num(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* 一次请求的消耗 + 今天的累计 */
  function renderUsage(last) {
    const el = $('#aiUsage');
    if (!el) return;
    const parts = [];
    if (last && Number(last.total)) {
      parts.push('本次 ' + num(last.total) + ' tokens'
        + (last.prompt || last.completion ? '（输入 ' + num(last.prompt) + ' · 输出 ' + num(last.completion) + '）' : '')
        + (last.rounds ? ' · ' + last.rounds + ' 轮' : ''));
    }
    parts.push('今日 ' + num(usageToday.total) + ' tokens · ' + usageToday.calls + ' 次');
    el.textContent = parts.join('　|　');
    el.title = '今日明细：输入 ' + num(usageToday.prompt) + ' / 输出 ' + num(usageToday.completion)
      + '（每天 0 点归零，只存在本机）';
  }

  /* 调试/测试用：能读到当前 AI 配置 */
  try { if (typeof window !== 'undefined') window.__PG_AI_CFG__ = aiCfg; } catch (e) { /* ignore */ }

  function aiLogEl(role, text) {
    const log = $('#aiLog');
    const hint = log.querySelector('.ai-hint');
    if (hint) hint.remove();
    const div = document.createElement('div');
    div.className = 'ai-msg ' + role;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function renderAiLog() {
    const log = $('#aiLog');
    log.innerHTML = '';
    if (!aiMsgs.length) {
      log.innerHTML = `<div class="ai-hint">先在下面「接口 / Key」里填上你的模型地址与 Key（如 <code>https://api.deepseek.com</code> + 自己的 Key），然后用中文描述想要的画面。<br>模型会自动检索标签库，把选好的标签直接放进「已选」；不想填 Key 也可以填 <code>http://127.0.0.1:8787</code> 改用本地服务。</div>`;
      return;
    }
    aiMsgs.forEach(m => aiLogEl(m.role === 'assistant' ? 'assistant' : 'user', m.content));
    if (aiLast) renderAiResult(aiLast);
  }

  function renderAiResult(res) {
    aiLast = res;
    if (res && res.usage) renderUsage(res.usage);
    const pos = visiblePrompts((res && res.positive) || []);
    const neg = visiblePrompts((res && res.negative) || []);
    const texts = visiblePrompts((res && res.texts) || []);
    $('#aiCount').textContent = String(pos.filter(it => !it.sep).length);
    $('#aiNote').textContent = neg.length ? `负面 ${neg.length} 个` : '';
    $('#aiChips').innerHTML = pos.map(it => it.sep
      ? '<span class="pchip sep"></span>'
      : `<span class="pchip${it.w > 1 ? ' wt' : ''}">${esc(it.en)}<span class="zh">(${esc(it.zh || '')})</span>${it.w > 1 ? `<b>×${it.w}</b>` : ''}</span>`
    ).join('') + (neg.length ? `<span class="parse-sep">负面</span>` + neg.map(it =>
      `<span class="pchip neg">${esc(it.en)}<span class="zh">(${esc(it.zh || '')})</span></span>`
    ).join('') : '');
    $('#aiTexts').innerHTML = texts.length
      ? `<div class="ai-sec">补充文本 <span class="muted">标签库表达不了的细节，已展开成自然英文短句</span></div>` +
      texts.map(it => `<span class="pchip text">${esc(it.en)}<span class="zh">(${esc(it.zh || '')})</span></span>`).join('')
      : '';
    $('#aiSrc').innerHTML = sourceLine(res);
    $('#aiResult').hidden = pos.length + neg.length + texts.length === 0;
  }

  /* 查证过程要能看见：用了哪个源、查到的角色标签、样本量 */
  function sourceLine(res) {
    const list = (res && res.sources) || [];
    if (!list.length) {
      return (res && res.lookups) ? '<div class="ai-src">本轮查过网，百科这次没给资料 —— 外观是模型按自己的理解推断的（回复里会标「推断」）</div>' : '';
    }
    const NAME = {
      local: '本地角色库', baike: '百度百科', anilist: 'AniList',
      biligame: 'biligame 维基', danbooru: 'Danbooru',
      vision: '视觉识图', kitsu: 'Kitsu'
    };
    const parts = list.map(s => {
      const nm = NAME[s.type] || s.type;
      if (s.type === 'danbooru') {
        const extra = s.total ? `（站内 ${s.posts} 张图 · 取了 ${s.total} 张统计外观）` : `（站内 ${s.posts} 张图）`;
        return `<a href="https://danbooru.donmai.us/wiki_pages/${encodeURIComponent(String(s.tag).replace(/ /g, '_'))}" target="_blank" rel="noreferrer">${esc(nm)}</a> · ${esc(s.tag)}${extra}`;
      }
      if ((s.type === 'biligame' || s.type === 'baike') && s.url) {
        return `<a href="${esc(s.url)}" target="_blank" rel="noreferrer">${esc(nm)}</a> · ${esc(s.tag)}`;
      }
      if (s.type === 'vision') {
        return `${esc(nm)} · ${esc(s.tag)}${s.total ? '（识别出 ' + s.total + ' 个外观标签）' : ''}`;
      }
      return `${esc(nm)} · ${esc(s.tag || '')}`;
    });
    return `<div class="ai-src">查证来源：${parts.join('　|　')}</div>`;
  }

  function aiBody() {
    return {
      model: aiCfg.model || 'deepseek-chat',
      apiKey: aiCfg.key || '',
      online: aiCfg.online !== false,
      /* 识图用的模型：留空就跟主模型一样。服务端会优先用这个配置 */
      vision: {
        base: aiCfg.base || '',
        model: aiCfg.visionModel || aiCfg.model || 'deepseek-chat',
        key: aiCfg.key || ''
      },
      messages: aiMsgs.slice(-12)
    };
  }

  async function aiSend() {
    if (aiBusy) return;
    const box = $('#aiMsg');
    const text = String(box.value || '').trim();
    if (!text) { toast('先说一句你想要什么'); return; }

    aiMsgs.push({ role: 'user', content: text });
    box.value = '';
    aiLogEl('user', text);
    const pending = aiLogEl('assistant', '思考中…');
    pending.classList.add('pending');

    aiBusy = true;
    $('#aiSend').disabled = true;
    try {
      const data = await aiCall();
      pending.remove();
      const reply = String(data.reply || '（模型没有返回文字）');
      aiMsgs.push({ role: 'assistant', content: reply });
      aiLogEl('assistant', reply);
      const u = data.usage || null;
      if (u) addUsage(u);
      renderAiResult({
        usage: u,
        online: data.online,
        positive: (data.positive || []).map(x => (x.sep ? { en: '', sep: true } : { en: x.en, zh: x.zh || zhLookup(x.en), w: Number(x.w) || 1 })),
        negative: (data.negative || []).map(x => ({ en: x.en, zh: x.zh || zhLookup(x.en) })),
        texts: (data.texts || []).map(x => ({ en: x.en, zh: x.zh || translateToZh(x.en) })),
        sources: data.sources || [],
        lookups: Number(data.lookups) || 0
      });
      if (data.note) $('#aiNote').textContent = data.note;
    } catch (err) {
      pending.remove();
      aiLogEl('error', aiErrorText(err));
      toast('AI 请求失败');
    } finally {
      aiBusy = false;
      $('#aiSend').disabled = false;
    }
  }

  /* 网络层失败（跨域被挡、服务没开、断网）在这里区分开，好给具体建议 */
  function isNetErr(e) {
    const s = String((e && e.message) || e);
    return (e instanceof TypeError) ||
      s.indexOf('Failed to fetch') >= 0 ||
      s.indexOf('NetworkError') >= 0 ||
      s.indexOf('Load failed') >= 0;
  }

  function aiErrorText(err) {
    const msg = String((err && err.message) || err);
    if (msg.indexOf('还没填') >= 0 || msg.indexOf('API Key') >= 0) return msg;
    if (isNetErr(err)) {
      return '连不上：Failed to fetch\n' +
        (aiIsServer()
          ? '当前是「本地服务」模式，但 ' + aiBaseUrl() + ' 没有响应。\n两个办法：① 把「接口」改成 https://api.deepseek.com 用浏览器直连；② 先把本地服务开起来。'
          : '当前是「浏览器直连」模式，' + aiBaseUrl() + ' 没能访问。\n可能是：接口地址写错、网络不通、或者浏览器拦了跨域请求。点上面的「测试连接」能看到更具体的原因。');
    }
    return '出错了：' + msg;
  }

  /* 服务模式：POST 给 server.mjs；直连模式：浏览器自己跟模型说话 */
  async function aiCall() {
    if (aiIsServer()) {
      try {
        return await aiCallServer();
      } catch (e) {
        /* 服务没开但手里有 Key —— 自动降级成直连，别让用户卡在这 */
        if (isNetErr(e) && aiCfg.key) {
          aiLogEl('assistant', '本地服务没连上，自动改用浏览器直连…');
          aiCfg.base = '';
          saveAiCfg();
          return await aiCallDirect();
        }
        throw e;
      }
    }
    return await aiCallDirect();
  }

  async function aiCallServer() {
    const resp = await fetch(aiBaseUrl() + '/api/llm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(aiBody())
    });
    let srv = null;
    try { srv = await resp.json(); } catch (e) { /* 非 JSON */ }
    if (!resp.ok || !srv || srv.error) {
      throw new Error((srv && srv.error) || ('本地服务返回 HTTP ' + resp.status));
    }
    return srv;
  }

  async function aiCallDirect() {
    if (typeof PG_AI === 'undefined' && !(window.PG_AI)) throw new Error('页面里没有加载 js/ai.js，无法直连模型');
    const api = (window.PG_AI || PG_AI);
    /* 把视觉模型塞进 ai.js：查角色时它会拿百科/AniList 的角色图直接识图 */
    if (api.setVision) {
      api.setVision({ base: aiBaseUrl(), model: aiCfg.visionModel || aiCfg.model || '', key: aiCfg.key || '' });
    }
    return await api.chatWithTools({
      messages: aiMsgs.slice(-12),
      apiKey: aiCfg.key,
      base: aiBaseUrl(),
      model: aiCfg.model || 'deepseek-chat',
      online: aiCfg.online !== false
    });
  }

  /* 「测试连接」：不发真实的选词请求，只探一下网络与鉴权到底通不通 */
  async function aiTest() {
    const line = aiLogEl('assistant', '测试连接中…');
    const url = aiBaseUrl();
    try {
      if (aiIsServer()) {
        const r = await fetch(url + '/api/health', { method: 'GET' });
        const j = await r.json().catch(() => null);
        line.textContent = r.ok
          ? '本地服务在线：' + (j ? (j.tags + ' 个标签，模型 ' + j.model + (j.hasKey ? '，服务端已有 Key' : '，服务端没有 Key')) : 'ok')
          : '本地服务返回 HTTP ' + r.status;
        return;
      }
      const r = await fetch(url + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (aiCfg.key || '') },
        body: JSON.stringify({
          model: aiCfg.model || 'deepseek-chat',
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1
        })
      });
      const txt = await r.text();
      if (r.ok) { line.textContent = '直连成功：' + url + '（模型 ' + (aiCfg.model || 'deepseek-chat') + '）'; return; }
      let detail = txt;
      try { detail = JSON.parse(txt).error.message || txt; } catch (e) { /* 原样 */ }
      line.textContent = '接口能连上，但返回 HTTP ' + r.status + '：' + String(detail).slice(0, 200) +
        (r.status === 401 ? '\nKey 不对或已失效。' : '');
    } catch (e) {
      line.textContent = aiErrorText(e);
    }
  }

  function applyAi(mode) {
    if (!aiLast) { toast('还没有可应用的选词结果'); return; }
    const pos = visiblePrompts(aiLast.positive || []);
    const neg = visiblePrompts(aiLast.negative || []);
    const texts = visiblePrompts(aiLast.texts || []);
    if (!pos.length && !neg.length && !texts.length) { toast('这次没有选中任何标签'); return; }
    if (mode === 'replace') { state.sel = []; state.neg = []; state.chars = []; state.appliedPresets = []; stateCharTags = []; }
    // 先切到正向，否则 addTag 会写进负面列表
    state.mode = 'pos';
    syncModeSeg();
    const beforeSel = state.sel.length;
    const beforeNeg = state.neg.length;

    /* 角色联动：AI 选到角色名（含省略括号、大小写不一致等宽容写法）时，
       和手动点角色一样，把它自带的服饰 / 发饰 / 体型一并选上 */
    const charHits = [];
    const charKeys = new Set();
    const charItems = new Set();
    for (const it of pos) {
      if (it.sep) continue;
      const r = resolveOne(it.en, true);
      if (r && r.char && !charKeys.has(r.char.key)) {
        charKeys.add(r.char.key);
        charHits.push(r.char);
        charItems.add(it);
      }
    }
    let autoAdded = 0;
    charHits.forEach(c => { autoAdded += expandCharacter(c); });

    pos.forEach(it => {
      if (it.sep) return;
      // 角色本体已由 expandCharacter 加入，别重复
      if (charItems.has(it)) return;
      /* 模型可能给出 \( 转义、被截断的括号、大小写不一致，先复位成标签库里的写法 */
      const r = resolveOne(it.en, true);
      let en = r ? r.en : it.en;
      if (!r) { const ct = cleanToken(it.en); if (ct && ct.s) en = ct.s; }
      addTag(en, (r && r.zh) || it.zh, it.w || 1);
    });
    texts.forEach(it => { addTag(it.en, it.zh, 1, 'text'); });
    neg.forEach(it => {
      const k = norm(it.en);
      if (!k) return;
      if (state.neg.some(x => x.key === k)) return;
      state.neg.push({ key: k, en: it.en, zh: it.zh || zhLookup(it.en), w: 1 });
    });

    const n = (state.sel.length - beforeSel) + (state.neg.length - beforeNeg);
    state.mode = 'pos';
    syncModeSeg();
    closeModal('modalAI');
    renderSelected();
    renderGrid();
    renderCharChip();
    save();
    toast(charHits.length
      ? 'AI 已选好 ' + n + ' 个标签，并套用「' + charHits.map(c => c.name).join('、') + '」的 ' + autoAdded + ' 项外观标签'
      : 'AI 已选好 ' + n + ' 个标签');
  }

  /* =====================================================================
     5.9 中英双向翻译
     ===================================================================== */

  function hasLatin(s) { return /[A-Za-z]/.test(String(s)); }

  /* 判断方向：有中文 → 出英文；纯英文 → 出中文 */
  function transDirection(src) { return isChinese(src) ? 'toEn' : (hasLatin(src) ? 'toZh' : 'toEn'); }

  async function translateZhToEn(src, online) {
    const items = translateText(src);
    const missAll = [];
    const ens = [];
    for (const it of items) {
      let en = it.en;
      if (!en && online && it.raw) {
        try { en = await onlineTranslate(it.raw); } catch (e) { /* 联网失败就用原文 */ }
      }
      if (it.miss && it.miss.length) missAll.push(...it.miss);
      if (en) ens.push(en);
    }
    return { out: ens.join(', '), miss: missAll };
  }

  async function translateEnToZh(src, online) {
    const local = translateToZh(src);
    if (!online) return { out: local, miss: [] };
    // 逐段检查：还留着整片英文的段，交给在线接口
    const segs = String(src).split(/[\n,;|]+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const seg of segs) {
      const z = translateToZh(seg);
      if (isChinese(z) && !/[a-z]{3,}/i.test(z)) { out.push(z); continue; }
      try { out.push(await onlineTranslateToZh(bareToken(seg))); }
      catch (e) { out.push(z); }
    }
    return { out: out.join('，'), miss: [] };
  }

  function forceOnlineOn() {
    const el = $('#transForce');
    return !!(el && el.checked);
  }

  async function runTranslate() {
    const src = String($('#transSrc').value || '').trim();
    if (!src) { toast('先粘贴要翻译的内容'); return; }
    const online = $('#transOnline').checked;
    const force = forceOnlineOn();
    const dir = transDirection(src);
    const stat = $('#transStat');
    stat.textContent = '翻译中…';

    let out = '';
    let engine = '';

    if (dir === 'toEn') {
      // 词库全覆盖时本地结果比免费机翻更准，直接用；强制在线则忽略
      const items = translateText(src);
      const local = items.filter(it => it.en).map(it => it.en).join(', ');
      const covered = items.length > 0 && items.every(it => it.en && !(it.miss && it.miss.length));
      if (covered && !force) {
        out = local;
        engine = '本地词库';
      } else if (online || force) {
        try { out = await serverTranslate(src, 'zh-CN', 'en'); engine = '在线翻译'; }
        catch (e) { out = ''; }
        if (!out || !hasLatin(out)) { out = local; engine = '本地词库'; }
      } else {
        out = local;
        engine = '本地词库';
      }
      if (out && !hasLatin(out)) out = '';
    } else if (online || force) {
      try {
        const t = await serverTranslate(src, 'en', 'zh-CN');
        if (t && /[\u4e00-\u9fff]/.test(t)) { out = t; engine = '在线翻译'; }
      } catch (e) { /* 退回本地词库 */ }
      if (!out) { out = translateToZh(src); engine = '本地词库'; }
    } else {
      out = translateToZh(src);
      engine = '本地词库';
    }

    if (!out) {
      stat.textContent = online
        ? '联网翻译失败，词库也没覆盖：请检查网络后重试'
        : '词库未覆盖，勾选「联网翻译」再试';
      $('#transOut').value = '';
      return;
    }
    $('#transOut').value = out;
    stat.textContent = '已完成 · ' + engine;
  }

  function transAddToSel() {
    const out = String($('#transOut').value || '').trim();
    if (!out) { toast('结果还是空的'); return; }
    if (isChinese(out)) { toast('结果是中文，先翻译成英文再加'); return; }
    const parts = out.split(/[\n,;|]+/).map(s => s.trim()).filter(Boolean);
    let n = 0;
    parts.forEach(p => { if (addTag(bareToken(p), translateToZh(p), 1)) n++; });
    renderSelected(); renderGrid(); save();
    toast(n ? `加入 ${n} 个` : '都已经在已选里了');
  }

  /* =====================================================================
     6. 弹窗
     ===================================================================== */

  const routedPages = {
    ai: ['modalAI','btnAI'], random: ['modalRandom','btnRandom'],
    characters: ['modalChar','btnChar'], presets: ['modalPreset','btnPreset'],
    custom: ['modalAdd','btnAdd'], settings: ['modalSettings','btnSettings']
  };
  let routedPage = 'library';
  const composerPages = new Set(['ai','random','characters','presets','custom']);
  const composer = $('#composer');
  const composerHome = composer.parentElement;
  function placeComposer(page) {
    const target = composerPages.has(page) ? document.getElementById(routedPages[page][0]) : composerHome;
    target.appendChild(composer);
  }
  const embedded = parent !== window;
  document.body.classList.toggle('embedded-generator', embedded);
  document.body.dataset.generatorPage = 'library';
  function isRoutedPage(m) {
    return embedded && m?.dataset.generatorPage === routedPage;
  }
  function openModal(id) {
    $$('.modal').forEach(m => { if (!isRoutedPage(m)) m.hidden = true; });
    const m = document.getElementById(id);
    if (m) m.hidden = false;
  }
  function closeModal(id) {
    const m = document.getElementById(id);
    if (isRoutedPage(m)) {
      // Results are applied in place; the same composer is visible on this page.
      return;
    }
    if (m) m.hidden = true;
  }
  function closeAll() { $$('.modal').forEach(m => { if (!isRoutedPage(m)) m.hidden = true; }); }
  function navigateGenerator(page) {
    if (page !== 'library' && !Object.hasOwn(routedPages,page)) page = 'library';
    if (page === routedPage) return;
    routedPage = page;
    document.body.dataset.generatorPage = page;
    $$('.modal').forEach(m => m.hidden = true);
    placeComposer(page);
    if (page !== 'library') document.getElementById(routedPages[page][1]).click();
    renderSelected();
    renderCharChip();
    window.scrollTo(0,0);
  }
  function searchGenerator(value) {
    const id = routedPage === 'characters' ? 'charSearch' : routedPage === 'presets' ? 'presetSearch' : routedPage === 'library' ? 'search' : null;
    if (!id) return;
    const input = document.getElementById(id);
    if (input.value === value) return;
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles:true}));
  }

  function renderCharModal() {
    const visible = CHARS.filter(c => promptVisible(c.tag));
    const tabs = ['全部', ...new Set(visible.map(c=>c.game).filter(Boolean))];
    if (state._game && !tabs.includes(state._game)) state._game = '全部';
    $('#gameTabs').innerHTML = tabs.map((g, i) =>
      `<button data-game="${esc(g)}" class="${(i === 0 && !state._game) || state._game === g ? 'active' : ''}">${esc(g)}${g === '全部' ? ' ' + visible.length : ' ' + visible.filter(c => c.game === g).length}</button>`
    ).join('');
    renderCharGrid();
  }

  function renderCharGrid() {
    const q = norm($('#charSearch').value || '');
    const game = state._game || '全部';
    const list = CHARS.filter(c => {
      if (!promptVisible(c.tag)) return false;
      if (game !== '全部' && c.game !== game) return false;
      if (!q) return true;
      return norm(c.name).includes(q) || norm(c.tag).includes(q) ||
        norm(c.game).includes(q) || String(c.name).includes($('#charSearch').value.trim());
    });
    if (!list.length) {
      $('#charGrid').innerHTML = `<div class="muted" style="padding:20px">没有匹配的角色</div>`;
      return;
    }
    $('#charGrid').innerHTML = list.map(c => `
      <div class="char-card${state.chars.some(x => x.key === c.key) ? ' on' : ''}" data-char="${esc(c.key)}" tabindex="0" role="button" aria-pressed="${state.chars.some(x => x.key === c.key)}">
        <span class="pc-tools">
          <button class="mini" data-cedit="${esc(c.key)}" title="改外观">✎</button>
          <span class="card-check" aria-hidden="true">✓</span>
        </span>
        <div class="cn">${esc(c.name)}</div>
        <div class="eg">${esc(c.tag)}</div>
        <div class="gm">${esc(c.game)} · ${c.auto.length} 项外观${c.custom ? ' · 已改' : ''}</div>

      </div>`).join('');
  }

  function renderPresetModal() {
    const qEl = $('#presetSearch');
    const q = norm(qEl ? qEl.value : '');
    const list = PRESETS.filter(p => (siteAdultAllowed() || p.adult !== true) && (!q || norm(p.name).includes(q) || norm(p.desc).includes(q)));
    if (!list.length) {
      $('#presetList').innerHTML = '<div class="muted" style="padding:20px">没有匹配的预设</div>';
      return;
    }
    const applied = p => state.appliedPresets.includes(p.key);
    $('#presetList').innerHTML = list.map(p => `
      <div class="preset-card${applied(p) ? ' on' : ''}" data-preset="${esc(p.key)}" tabindex="0" role="button" aria-pressed="${applied(p)}">
        <div class="pc-head">
          <b>${esc(p.name)}</b>
          <span class="pc-tools">
            <button class="mini" data-pedit="${esc(p.key)}" title="编辑">✎</button>
            <span class="card-check" aria-hidden="true">✓</span>
          </span>
        </div>
        <p>${esc(p.desc)}</p>
        <p class="pc-meta">${visiblePrompts(p.tags).length} 个标签${p.custom ? ' · 已改' : ''}</p>

      </div>`).join('');
  }

  /* ---------- 编辑区折叠（默认收起，点 ✎ / 新增 才展开） ---------- */

  function setFold(sel, folded) {
    const panel = $(sel);
    const btn = $(sel === '#presetEdit' ? '#peFold' : '#ceFold');
    const card = $(sel === '#presetEdit' ? '#modalPreset .modal-card' : '#modalChar .modal-card');
    if (!panel) return;
    panel.classList.toggle('folded', !!folded);
    /* 编辑时整个弹窗切成「编辑模式」：列表隐藏，编辑区占满，输入框自然变高 */
    if (card) card.classList.toggle('editing', !folded && !panel.hidden);
    if (btn) {
      btn.textContent = folded ? '▸' : '▾';
      btn.title = folded ? '展开编辑区' : '收起编辑区';
    }
  }

  /* ---------- 预设编辑器 ---------- */

  let editPresetKey = null;

  function openPresetEditor(key) {
    const isNew = !key;
    const p = isNew ? { name: '', desc: '', tags: [] } : PRESETS.find(x => x.key === key);
    if (!p) return;
    editPresetKey = isNew ? '__new' : key;
    $('#presetEdit').hidden = false;
    setFold('#presetEdit', false);
    $('#presetEditTitle').textContent = isNew ? '新增预设' : '编辑预设';
    $('#presetEditHint').textContent = isNew
      ? '写一个自己的预设，之后能随时点开用'
      : (p.custom ? '这是你改过的预设，可以再改回去' : '这是内置预设，改完会另存一份，不影响原始数据');
    $('#peName').value = p.name;
    $('#peDesc').value = p.desc;
    $('#peTags').value = tagText(p.tags);
    $('#peDelete').hidden = isNew;
    try { $('#peName').focus(); } catch (e) { /* ignore */ }
  }

  function closePresetEditor() {
    editPresetKey = null;
    setFold('#presetEdit', true);
    $('#presetEdit').hidden = true;
  }

  function savePresetEditor() {
    const name = String($('#peName').value || '').trim();
    const desc = String($('#peDesc').value || '').trim();
    const tags = parseTagText($('#peTags').value);
    if (!name) { toast('先给预设起个名字'); return; }
    if (!tags.length) { toast('至少写一个标签（英文|中文）'); return; }

    if (editPresetKey === '__new') {
      const key = 'u' + Date.now().toString(36);
      CUSTOM.presets.push({ key, name, desc, tags: tagText(tags) });
      PRESETS.push({ key, name, desc, tags, custom: true });
    } else {
      const p = PRESETS.find(x => x.key === editPresetKey);
      if (!p) return;
      p.name = name; p.desc = desc; p.tags = tags; p.custom = true;
      if (p.key.charAt(0) === 'u') {
        const u = CUSTOM.presets.find(x => x.key === p.key);
        if (u) { u.name = name; u.desc = desc; u.tags = tagText(tags); }
      } else {
        CUSTOM.presetEdit[p.key] = { name, desc, tags: tagText(tags) };
      }
    }
    tags.forEach(t => idxAdd(t.en, t.zh));
    saveCustom();
    closePresetEditor();
    renderPresetModal();
    toast('预设已保存');
  }

  function deletePreset(key) {
    const p = PRESETS.find(x => x.key === key);
    if (!p) return;
    const i = PRESETS.indexOf(p);
    if (i >= 0) PRESETS.splice(i, 1);
    if (key.charAt(0) === 'u') {
      CUSTOM.presets = CUSTOM.presets.filter(x => x.key !== key);
    } else {
      if (CUSTOM.presetDel.indexOf(key) < 0) CUSTOM.presetDel.push(key);
      delete CUSTOM.presetEdit[key];
    }
    saveCustom();
    if (editPresetKey === key) closePresetEditor();
    releaseGroup('preset:' + key, true);
    state.appliedPresets = state.appliedPresets.filter(x => x !== key);
    renderSelected();
    save();
    renderPresetModal();
    toast('预设已删除');
  }

  function resetPresets() {
    if (!Object.keys(CUSTOM.presetEdit).length && !CUSTOM.presetDel.length) {
      toast('内置预设都是原样的');
      return;
    }
    CUSTOM.presetEdit = {};
    CUSTOM.presetDel = [];
    saveCustom();
    location.reload();
  }

  /* ---------- 角色编辑器 ---------- */

  let editCharKey = null;

  function openCharEditor(key) {
    const isNew = !key;
    const c = isNew ? { name: '', game: '', tag: '', charZh: '', auto: [] } : CHARS.find(x => x.key === key);
    if (!c) return;
    editCharKey = isNew ? '__new' : key;
    $('#charEdit').hidden = false;
    setFold('#charEdit', false);
    $('#charEditTitle').textContent = isNew ? '新增角色' : '编辑角色';
    $('#charEditHint').textContent = isNew
      ? '角色标签要写全，例如 amiya (arknights)'
      : '外观标签会在选中这个角色时一起带上';
    $('#ceName').value = c.name;
    $('#ceGame').value = c.game;
    $('#ceTag').value = c.tag;
    $('#ceZh').value = c.charZh;
    $('#ceAuto').value = tagText(c.auto);
    $('#ceDelete').hidden = isNew;
    try { $('#ceName').focus(); } catch (e) { /* ignore */ }
  }

  function closeCharEditor() {
    editCharKey = null;
    setFold('#charEdit', true);
    $('#charEdit').hidden = true;
  }

  function saveCharEditor() {
    const name = String($('#ceName').value || '').trim();
    const game = String($('#ceGame').value || '').trim() || '自定义';
    const tag = String($('#ceTag').value || '').trim();
    const charZh = String($('#ceZh').value || '').trim() || (name ? name + '（' + game + '）' : '');
    const auto = parseTagText($('#ceAuto').value);
    if (!name) { toast('先填角色名'); return; }
    if (!tag) { toast('提示词标签不能空，例如 amiya (arknights)'); return; }

    if (editCharKey === '__new') {
      const key = 'u' + Date.now().toString(36);
      CUSTOM.chars.push({ key, name, game, tag, charZh, auto: tagText(auto) });
      CHARS.push({ key, name, game, tag, charZh, auto, custom: true });
    } else {
      const c = CHARS.find(x => x.key === editCharKey);
      if (!c) return;
      c.name = name; c.game = game; c.tag = tag; c.charZh = charZh;
      c.auto = auto; c.custom = true;
      if (c.key.charAt(0) === 'u') {
        const u = CUSTOM.chars.find(x => x.key === c.key);
        if (u) { u.name = name; u.game = game; u.tag = tag; u.charZh = charZh; u.auto = tagText(auto); }
      } else {
        CUSTOM.charEdit[c.key] = { name, game, tag, charZh, auto: tagText(auto) };
      }
    }
    idxAdd(tag, charZh);
    auto.forEach(t => idxAdd(t.en, t.zh));
    saveCustom();
    closeCharEditor();
    renderCharModal();
    renderGrid();
    const hitIdx = state.chars.findIndex(x => x.key === editCharKey);
    if (hitIdx >= 0) {
      const c = CHARS.find(x => x.key === editCharKey);
      if (c) {
        state.chars[hitIdx] = Object.assign({}, state.chars[hitIdx], { name: c.name, tag: c.tag, charZh: c.charZh });
        renderCharChip();
        renderSelected();
      }
    }
    toast('角色已保存');
  }

  function deleteChar(key) {
    const c = CHARS.find(x => x.key === key);
    if (!c) return;
    const i = CHARS.indexOf(c);
    if (i >= 0) CHARS.splice(i, 1);
    if (key.charAt(0) === 'u') {
      CUSTOM.chars = CUSTOM.chars.filter(x => x.key !== key);
    } else {
      if (CUSTOM.charDel.indexOf(key) < 0) CUSTOM.charDel.push(key);
      delete CUSTOM.charEdit[key];
    }
    saveCustom();
    if (editCharKey === key) closeCharEditor();
    releaseGroup('character:' + key, true);
    state.chars = state.chars.filter(x => x.key !== key);
    syncCharTags();
    renderSelected();
    renderCharChip();
    save();
    renderCharModal();
    toast('角色已删除');
  }

  function resetChars() {
    if (!Object.keys(CUSTOM.charEdit).length && !CUSTOM.charDel.length) {
      toast('内置角色都是原样的');
      return;
    }
    CUSTOM.charEdit = {};
    CUSTOM.charDel = [];
    saveCustom();
    location.reload();
  }

  function fillPresetFromSelection() {
    const list = currentList().filter(t => t.kind !== 'text');
    if (!list.length) { toast('还没选标签'); return; }
    $('#peTags').value = tagText(list.map(t => ({ en: t.en, zh: t.zh || zhLookup(t.en) })));
    toast('已填入 ' + list.length + ' 个标签');
  }

  /* =====================================================================
     7. 导入导出
     ===================================================================== */

  function exportData() {
    const data = {
      app: 'Prompt Forge', version: 1, exportedAt: new Date().toISOString(),
      sel: state.sel, neg: state.neg, custom: state.custom,
      presets: CUSTOM.presets, presetEdit: CUSTOM.presetEdit, presetDel: CUSTOM.presetDel,
      chars: CUSTOM.chars, charEdit: CUSTOM.charEdit, charDel: CUSTOM.charDel,
      settings: { showZh: state.showZh, escape: state.escape, syntax: state.syntax, randomN: state.randomN }
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'prompt-forge-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('已导出 JSON 备份');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(String(reader.result));
        if (Array.isArray(d.sel)) state.sel = d.sel.filter(x => x && x.en).map(fixItem);
        if (Array.isArray(d.neg)) state.neg = d.neg.filter(x => x && x.en).map(fixItem);
        if (Array.isArray(d.custom)) {
          state.custom = d.custom.filter(x => x && x.en).map(x => ({ en: x.en, zh: x.zh || '' }));
          state.custom.forEach(t => { idxAdd(t.en, t.zh); dictAdd(t.zh, t.en); });
          rebuildDictKeys();
        }
        /* 备份里如果带了自定义预设 / 角色，就合并进来（不是覆盖，防止互相冲掉） */
        let mergedPresets = 0;
        let mergedChars = 0;
        if (Array.isArray(d.presets)) {
          d.presets.forEach(u => {
            if (!u || !u.key) return;
            if (CUSTOM.presets.some(x => x.key === u.key)) return;
            CUSTOM.presets.push(u);
            mergedPresets++;
          });
        }
        if (d.presetEdit && typeof d.presetEdit === 'object') {
          Object.keys(d.presetEdit).forEach(k => { CUSTOM.presetEdit[k] = d.presetEdit[k]; });
        }
        if (Array.isArray(d.presetDel)) {
          d.presetDel.forEach(k => { if (CUSTOM.presetDel.indexOf(k) < 0) CUSTOM.presetDel.push(k); });
        }
        if (Array.isArray(d.chars)) {
          d.chars.forEach(u => {
            if (!u || !u.key) return;
            if (CUSTOM.chars.some(x => x.key === u.key)) return;
            CUSTOM.chars.push(u);
            mergedChars++;
          });
        }
        if (d.charEdit && typeof d.charEdit === 'object') {
          Object.keys(d.charEdit).forEach(k => { CUSTOM.charEdit[k] = d.charEdit[k]; });
        }
        if (Array.isArray(d.charDel)) {
          d.charDel.forEach(k => { if (CUSTOM.charDel.indexOf(k) < 0) CUSTOM.charDel.push(k); });
        }
        const hasCustom = mergedPresets || mergedChars || d.presetEdit || d.charEdit || d.presetDel || d.charDel;
        if (hasCustom) {
          saveCustom();
          state.chars = [];
          state.appliedPresets = [];
          state.sel.forEach(t => { delete t.groupOwners; delete t.groupOnly; });
          stateCharTags = [];
          applyCustom();
          renderAll();
          save();
          toast('导入成功，自定义预设与角色已合并（刷新后全部生效）');
        } else {
          state.chars = [];
          state.appliedPresets = [];
          state.sel.forEach(t => { delete t.groupOwners; delete t.groupOnly; });
          stateCharTags = [];
          renderAll();
          save();
          toast('导入成功');
        }
      } catch (e) {
        toast('文件格式不正确');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* =====================================================================
     8. 事件绑定
     ===================================================================== */

  function syncModeSeg() {
    $$('#modeSeg button').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
  }

  function renderAll() {
    renderNav();
    renderGrid();
    renderSelected();
    renderCharChip();
    renderRandom();
  }

  let clearSnapshot = null;
  function clearSelection(all = false) {
    commitOutput();
    const positive = all || state.mode === 'pos';
    const negative = all || state.mode === 'neg';
    if (!(positive && (state.sel.length || state.chars.length || state.appliedPresets.length)) && !(negative && state.neg.length)) return;
    clearSnapshot = {
      sel: positive ? state.sel.slice() : [],
      neg: negative ? state.neg.slice() : [],
      chars: positive ? state.chars.slice() : [],
      presets: positive ? state.appliedPresets.slice() : []
    };
    if (positive) { state.sel = []; state.chars = []; state.appliedPresets = []; syncCharTags(); }
    if (negative) state.neg = [];
    $('#btnUndoClear').hidden = false;
    renderAll();
    save();
    toast(all ? '已清空全部已选提示词，可撤销' : '已清空当前提示词，可撤销');
  }
  function undoClearSelection() {
    if (!clearSnapshot) return;
    const merge = (before, now) => {
      const previous = new Map(before.map(x => [x.key, x]));
      const keys = new Set(now.map(x => x.key));
      return before.filter(x => !keys.has(x.key)).concat(now.map(x => {
        const old = previous.get(x.key);
        if (!old?.groupOwners) return x;
        return { ...x, groupOwners: [...new Set([...old.groupOwners, ...(x.groupOwners || [])])],
          groupOnly: old.groupOnly === true && x.groupOnly === true };
      }));
    };
    state.sel = merge(clearSnapshot.sel, state.sel);
    state.neg = merge(clearSnapshot.neg, state.neg);
    state.chars = merge(clearSnapshot.chars, state.chars);
    state.appliedPresets = [...new Set([...clearSnapshot.presets, ...state.appliedPresets])];
    syncCharTags();
    clearSnapshot = null;
    $('#btnUndoClear').hidden = true;
    renderAll();
    save();
    toast('已撤销清空');
  }

  function bind() {
    /* 分类导航 */
    el.catNav.addEventListener('click', e => {
      const b = e.target.closest('.cat-item');
      if (!b) return;
      state.cat = b.dataset.cat;
      state.q = '';
      el.search.value = '';
      if (embedded) { try { parent.SITE_SHELL?.clearGeneratorSearchFromFrame(); } catch {} }
      renderNav();
      renderGrid();
    });

    /* 标签点击 */
    el.grid.addEventListener('click', e => {
      const del = e.target.closest('.x');
      const trh0 = e.target.closest('[data-tr]');
      if (trh0) { e.stopPropagation(); openTrQuick(trh0.getAttribute('data-tr')); return; }
      if (del) {
        e.stopPropagation();
        const chip = del.closest('.chip');
        const en = chip && chip.dataset.en;
        if (!en) return;
        state.custom = state.custom.filter(t => norm(t.en) !== norm(en));
        state.sel = state.sel.filter(t => norm(t.en) !== norm(en));
        state.neg = state.neg.filter(t => norm(t.en) !== norm(en));
        renderSelected();
        renderGrid();
        save();
        return;
      }
      const chip = e.target.closest('.chip');
      if (!chip) return;
      if (chip.dataset.char) { applyCharacter(chip.dataset.char); return; }
      const en = chip.dataset.en;
      if (!en) return;
      toggleTag(en, e.shiftKey);
      renderSelected();
      chip.classList.toggle('on');
      save();
    });

    /* 已选列表操作 */
    el.selList.addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]');
      const trh1 = e.target.closest('[data-tr]');
      if (trh1) { e.stopPropagation(); openTrQuick(trh1.getAttribute('data-tr')); return; }
      const wEl = e.target.closest('.w[data-wedit]');
      if (wEl) { e.stopPropagation(); startWeightEdit(wEl.closest('.sel-item')); return; }
      const tEl = e.target.closest('.sel-txt[data-editable]');
      if (tEl && !e.target.closest('.w')) { e.stopPropagation(); startSelRename(tEl.closest('.sel-item')); return; }
      if (!btn) return;
      const row = btn.closest('.sel-item');
      if (!row) return;
      const key = row.dataset.key;
      const list = currentList();
      const i = list.findIndex(x => x.key === key);
      if (i < 0) return;
      const act = btn.dataset.act;
      if (act === 'del') list.splice(i, 1);
      else if (act === 'up' && i > 0) { const t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; }
      else if (act === 'down' && i < list.length - 1) { const t = list[i + 1]; list[i + 1] = list[i]; list[i] = t; }
      else if (act === 'inc') list[i].w = clamp(Number(((list[i].w || 1) + 0.05).toFixed(2)), 0.1, 2);
      else if (act === 'dec') list[i].w = clamp(Number(((list[i].w || 1) - 0.05).toFixed(2)), 0.1, 2);
      renderSelected();
      renderGrid();
      save();
    });

    /* 正向 / 负面切换 */
    $('#modeSeg').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      state.mode = b.dataset.mode;
      syncModeSeg();
      renderSelected();
      renderGrid();
    });

    $('#btnClear').addEventListener('click', () => clearSelection());
    $('#btnUndoClear').addEventListener('click', undoClearSelection);

    /* 搜索 */
    let st = null;
    el.search.addEventListener('input', () => {
      clearTimeout(st);
      st = setTimeout(() => {
        state.q = el.search.value;
        renderGrid();
      }, 120);
    });

    /* 搜不到时：把搜索框里的词一键收进自定义，并直接选中 */
    el.empty.addEventListener('click', e => {
      const btn = e.target.closest('#btnCollect');
      if (!btn) return;
      const raw = el.search.value.trim();
      if (!raw || !promptVisible(raw)) return;
      const isNew = collectNewTag(raw, '');
      const k = norm(raw);
      const cur = currentList();
      if (!cur.some(x => norm(x.en) === k)) {
        cur.push({ key: k, en: raw, zh: zhLookup(raw) || trGet(raw) || '', w: 1 });
      }
      state.cat = 'custom';
      el.search.value = '';
      state.q = '';
      renderAll();
      save();
      toast(isNew ? ('已收录「' + raw + '」到自定义，并加入当前列表')
        : ('「' + raw + '」已在库里，已加入当前列表'));
    });

    /* 输出控制 */
    $('#syntax').addEventListener('change', e => {
      state.syntax = e.target.value;
      $('#setSyntax').value = state.syntax;
      $('#chkEscape').disabled = state.syntax !== 'sd';
      renderOutput();
      renderRandom();
      save();
    });
    $('#chkEscape').addEventListener('change', e => {
      state.escape = e.target.checked;
      renderOutput();
      save();
    });
    $('#chkZh').addEventListener('change', e => {
      state.showZh = e.target.checked;
      renderGrid();
      renderSelected();
      renderRandom();
      save();
    });

    $('#btnCopy').addEventListener('click', () => copyText(el.output.value));

    /* 顶部按钮 */
    $('#btnChar').addEventListener('click', () => { renderCharModal(); openModal('modalChar'); });
    $('#btnPreset').addEventListener('click', () => { renderPresetModal(); openModal('modalPreset'); });
    $('#btnSaves')?.addEventListener('click', () => { renderSaves(); openModal('modalSaves'); });
    $('#btnAdd').addEventListener('click', () => {
      if (!embedded) {
        $('#addInput').value = '';
        $('#addResult').value = '';
        $('#addPreview').innerHTML = '';
        $('#addTransStat').textContent = '';
      }
      openModal('modalAdd');
      if (!embedded) $('#addInput').focus();
    });
    $('#btnRandom').addEventListener('click', () => {
      openModal('modalRandom');
      if (!embedded || !state.randomSet?.length) generateRandom();
      else renderRandom();
    });
    $('#btnAI').addEventListener('click', () => {
      $('#aiBase').value = aiCfg.base || '';
      $('#aiModel').value = aiCfg.model;
      $('#aiKey').value = aiCfg.key;
      const vEl = $('#aiVision');
      if (vEl) vEl.value = aiCfg.visionModel || '';
      const chk = $('#aiOnline');
      if (chk) chk.checked = aiCfg.online !== false;
      renderUsage();
      renderAiLog();
      openModal('modalAI');
      if (!embedded) $('#aiMsg').focus();
    });
    $('#btnAiSave').addEventListener('click', () => {
      aiCfg.base = (($('#aiBase').value || '').trim()).replace(/\/+$/, '');
      aiCfg.model = ($('#aiModel').value || 'deepseek-chat').trim();
      aiCfg.key = $('#aiKey').value.trim();
      const vEl2 = $('#aiVision');
      aiCfg.visionModel = vEl2 ? vEl2.value.trim() : '';
      saveAiCfg();
      toast('接口设置已保存' + (aiIsServer() ? '（本地服务模式）' : '（浏览器直连模式）'));
    });
    const btnAiTest = $('#btnAiTest');
    if (btnAiTest) btnAiTest.addEventListener('click', aiTest);
    const aiOnline = $('#aiOnline');
    if (aiOnline) {
      aiOnline.checked = aiCfg.online !== false;
      aiOnline.addEventListener('change', () => {
        aiCfg.online = !!aiOnline.checked;
        saveAiCfg();
        toast(aiCfg.online ? '联网查证：开（点名角色会上网核对）' : '快速模式：关（不联网，直接选词）');
      });
    }
    $('#btnAiClear').addEventListener('click', () => {
      aiMsgs = [];
      aiLast = null;
      $('#aiResult').hidden = true;
      renderAiLog();
    });
    $('#aiSend').addEventListener('click', aiSend);
    $('#aiMsg').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aiSend(); }
    });
    $('#aiApply').addEventListener('click', () => applyAi('replace'));
    $('#aiAppend').addEventListener('click', () => applyAi('append'));
    $('#btnTrans')?.addEventListener('click', () => {
      $('#transStat').textContent = '';
      openModal('modalTrans');
      setTimeout(() => $('#transSrc').focus(), 30);
    });
    $('#btnTransRun').addEventListener('click', runTranslate);
    $('#btnTransSwap').addEventListener('click', () => {
      const out = $('#transOut').value;
      $('#transOut').value = $('#transSrc').value;
      $('#transSrc').value = out;
      $('#transStat').textContent = '';
    });
    $('#btnTransCopy').addEventListener('click', () => {
      copyText(String($('#transOut').value || ''), '结果已复制');
    });
    $('#btnTransSel').addEventListener('click', transAddToSel);
    $('#transSrc').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runTranslate(); }
    });
    ['#chkOnline', '#transOnline'].forEach(sel => {
      $(sel).addEventListener('change', e => {
        state.online = !!e.target.checked;
        $('#chkOnline').checked = state.online;
        $('#transOnline').checked = state.online;
        save();
      });
    });
    $('#transForce').addEventListener('change', e => {
      state.forceOnline = !!e.target.checked;
      save();
    });
    $('#chkOrder').addEventListener('change', e => {
      state.autoOrder = e.target.checked;
      renderSelected();
      save();
    });
    $('#btnParse')?.addEventListener('click', () => {
      $('#parseStat').textContent = '等待识别…';
      $('#parseChips').innerHTML = '';
      $('#parseUnknownBox').hidden = true;
      $('#btnParseApply').disabled = !$('#parseInput').value.trim();
      openModal('modalParse');
      setTimeout(() => $('#parseInput').focus(), 30);
    });
    $('#btnParseRun').addEventListener('click', () => runParse(false));
    $('#btnParseApply').addEventListener('click', () => runParse(true));

    /* ---------- 图片反推 ---------- */
    const btnImg = $('#btnImg');
    if (btnImg) btnImg.addEventListener('click', () => { resetImg(); openModal('modalImg'); });
    const imgDrop = $('#imgDrop');
    const imgFileEl = $('#imgFile');
    if (imgDrop && imgFileEl) {
      imgDrop.addEventListener('click', e => { if (e.target !== imgFileEl) imgFileEl.click(); });
      imgFileEl.addEventListener('change', () => {
        const f = imgFileEl.files && imgFileEl.files[0];
        if (f) handleImage(f);
      });
      imgDrop.addEventListener('dragover', e => { e.preventDefault(); imgDrop.classList.add('over'); });
      imgDrop.addEventListener('dragleave', () => imgDrop.classList.remove('over'));
      imgDrop.addEventListener('drop', e => {
        e.preventDefault();
        imgDrop.classList.remove('over');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleImage(f);
      });
    }
    document.addEventListener('paste', e => {
      const box = $('#modalImg');
      if (!box || box.hidden) return;
      const items = (e.clipboardData && e.clipboardData.items) || [];
      for (let i = 0; i < items.length; i++) {
        if (String(items[i].type || '').indexOf('image/') === 0) {
          const f = items[i].getAsFile();
          if (f) { e.preventDefault(); handleImage(f); return; }
        }
      }
    });
    const btnImgApply = $('#btnImgApply');
    if (btnImgApply) btnImgApply.addEventListener('click', applyImg);
    const btnImgCopyRaw = $('#btnImgCopyRaw');
    if (btnImgCopyRaw) btnImgCopyRaw.addEventListener('click', () => {
      copyText(String($('#imgRaw').textContent || ''));
    });
    const btnImgCopyModel = $('#btnImgCopyModel');
    if (btnImgCopyModel) btnImgCopyModel.addEventListener('click', () => {
      const info = imgResult && imgResult.info;
      if (!info) return;
      copyText(genInfoText(info));
      toast('底模 / LoRA 信息已复制');
    });
    const modelBox = $('#imgModelBox');
    if (modelBox) modelBox.addEventListener('click', e => {
      const a = e.target.closest('a[data-civitai-hash],a[data-civitai-name]');
      if (!a) return;
      e.preventDefault();
      const h = a.getAttribute('data-civitai-hash');
      const n = a.getAttribute('data-civitai-name');
      const url = h ? civitaiHashUrl(h) : civitaiSearchUrl(n);
      if (url) window.open(url, '_blank', 'noopener');
    });
    $('#parseInput').addEventListener('input', () => {
      $('#btnParseApply').disabled = !$('#parseInput').value.trim();
    });
    $('#parseInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runParse(true); }
    });
    ['#parseSmart', '#parseFuzzy', '#parseUnknown'].forEach(s => {
      $(s).addEventListener('change', () => { if (lastParsed) runParse(false); });
    });
    $('#btnSettings').addEventListener('click', () => {
      $('#setSyntax').value = state.syntax;
      $('#setRandom').value = state.randomN;
      $('#setAutosave').checked = state.autosave;
      openModal('modalSettings');
    });

    /* 弹窗关闭 */
    $$('.modal').forEach(m => {
      m.addEventListener('click', e => {
        if (!isRoutedPage(m) && (e.target === m || e.target.closest('[data-close]'))) m.hidden = true;
      });
    });

    /* 角色弹窗 */
    $('#gameTabs').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      state._game = b.dataset.game;
      $$('#gameTabs button').forEach(x => x.classList.toggle('active', x === b));
      renderCharGrid();
    });
    $('#charSearch').addEventListener('input', renderCharGrid);
    const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };

    $('#charGrid').addEventListener('click', e => {
      const edit = e.target.closest('[data-cedit]');
      if (edit) { e.stopPropagation(); openCharEditor(edit.dataset.cedit); return; }
      const card = e.target.closest('[data-char]');
      if (card) applyCharacter(card.dataset.char);
    });
    on('#charGrid', 'keydown', e => {
      if (e.target.matches('[data-char]') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault(); applyCharacter(e.target.dataset.char);
        [...$('#charGrid').querySelectorAll('[data-char]')].find(card => card.dataset.char === e.target.dataset.char)?.focus();
      }
    });
    on('#btnCharNew', 'click', () => openCharEditor(null));
    on('#btnCharReset', 'click', resetChars);
    on('#ceSave', 'click', saveCharEditor);
    on('#ceCancel', 'click', closeCharEditor);
    on('#ceDelete', 'click', () => { if (editCharKey && editCharKey !== '__new') deleteChar(editCharKey); });

    /* 预设弹窗 */
    $('#presetList').addEventListener('click', e => {
      const edit = e.target.closest('[data-pedit]');
      if (edit) { e.stopPropagation(); openPresetEditor(edit.dataset.pedit); return; }
      const card = e.target.closest('[data-preset]');
      if (card) applyPreset(card.dataset.preset);
    });
    on('#presetList', 'keydown', e => {
      if (e.target.matches('[data-preset]') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault(); applyPreset(e.target.dataset.preset);
        [...$('#presetList').querySelectorAll('[data-preset]')].find(card => card.dataset.preset === e.target.dataset.preset)?.focus();
      }
    });
    on('#btnSaveNow', 'click', saveCurrent);
    on('#btnSaveWipe', 'click', deleteAllSaves);
    on('#saveList', 'click', e => {
      const del = e.target.closest('[data-sdel]');
      if (del) { deleteSave(del.dataset.sdel); return; }
      const load = e.target.closest('[data-sload]');
      if (load) loadSave(load.dataset.sload);
    });
    on('#btnPresetNew', 'click', () => openPresetEditor(null));
    on('#btnPresetReset', 'click', resetPresets);
    on('#presetSearch', 'input', renderPresetModal);
    on('#peFold', 'click', () => {
      const panel = $('#presetEdit');
      if (panel && !panel.classList.contains('folded')) closePresetEditor();
      else openPresetEditor(editPresetKey && editPresetKey !== '__new' ? editPresetKey : null);
    });
    on('#ceFold', 'click', () => {
      const panel = $('#charEdit');
      if (panel && !panel.classList.contains('folded')) closeCharEditor();
      else openCharEditor(editCharKey && editCharKey !== '__new' ? editCharKey : null);
    });
    on('#peSave', 'click', savePresetEditor);
    on('#peCancel', 'click', closePresetEditor);
    on('#peFromSel', 'click', fillPresetFromSelection);
    on('#peDelete', 'click', () => { if (editPresetKey && editPresetKey !== '__new') deletePreset(editPresetKey); });

    /* 角色 chip 解除 */
    el.charChip.addEventListener('click', ev => {
      const chip = ev.target && ev.target.closest ? ev.target.closest('[data-cchar]') : null;
      if (!chip) return;
      if (chip.dataset.cchar === '__all') clearCharacter();
      else removeCharacter(chip.dataset.cchar);
    });

    /* 随机弹窗 */
    $('#randScene').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      state.randomScene = b.dataset.scene;
      $$('#randScene button').forEach(x => x.classList.toggle('active', x === b));
      generateRandom();
    });
    $('#btnReroll').addEventListener('click', generateRandom);
    ['#randArtist', '#randQuality', '#randDice'].forEach(s => {
      $(s).addEventListener('change', generateRandom);
    });
    $('#randChips').addEventListener('click', e => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.randomSet.splice(Number(p.dataset.i), 1);
      renderRandom();
    });
    $('#btnRandCopy').addEventListener('click', () => copyText($('#randOutput').value));
    $('#btnRandApply').addEventListener('click', () => {
      const list = visiblePrompts(state.randomSet || []);
      if (!list.length) { toast('先生成一组标签'); return; }
      let n = 0;
      state.mode = 'pos';
      list.forEach(t => { if (addTag(t.en, t.zh, 1)) n++; });
      syncModeSeg();
      closeModal('modalRandom');
      renderSelected();
      renderGrid();
      save();
      toast(`已加入 ${n} 个随机标签`);
    });

    /* 新增 / 翻译 */
    $('#btnTranslate').addEventListener('click', doTranslate);
    $('#addInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doTranslate(); }
    });
    $('#btnSaveCustom').addEventListener('click', () => {
      const items = collectAddItems();
      if (!items.length) { toast('没有可保存的标签'); return; }
      let n = 0;
      items.forEach(it => {
        if (!it.en) return;
        if (state.custom.some(t => norm(t.en) === norm(it.en))) return;
        state.custom.push({ en: it.en, zh: it.zh || zhLookup(it.en) });
        idxAdd(it.en, it.zh); dictAdd(it.zh, it.en); n++;
      });
      if (n) { rebuildDictKeys(); save(); toast(`已保存 ${n} 个自定义标签`); }
      else toast('这些标签已经在库里了');
    });
    $('#btnAddToSel').addEventListener('click', () => {
      const items = collectAddItems();
      if (!items.length) { toast('没有可加入的标签'); return; }
      let n = 0;
      state.mode = 'pos';
      items.forEach(it => { if (it.en && addTag(it.en, it.zh, 1)) n++; });
      syncModeSeg();
      closeModal('modalAdd');
      renderSelected();
      renderGrid();
      save();
      toast(`已加入 ${n} 个标签`);
    });
    $('#addResult').addEventListener('input', () => {
      const items = resultItems();
      renderPreview(items, $('#addPreview'));
    });

    /* 设置 */
    $('#setSyntax').addEventListener('change', e => {
      state.syntax = e.target.value;
      $('#syntax').value = state.syntax;
      $('#chkEscape').disabled = state.syntax !== 'sd';
      renderOutput(); renderRandom(); save();
    });
    $('#setRandom').addEventListener('change', e => {
      state.randomN = clamp(parseInt(e.target.value, 10) || 8, 2, 20);
      save();
    });
    $('#setAutosave').addEventListener('change', e => {
      state.autosave = e.target.checked;
      if (state.autosave) save();
    });
    $('#btnExport').addEventListener('click', exportData);
    $('#btnExport2').addEventListener('click', exportData);
    $('#btnImport').addEventListener('click', () => $('#fileImport').click());
    $('#btnImport2').addEventListener('click', () => $('#fileImport').click());
    $('#fileImport').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) importData(f);
      e.target.value = '';
    });
    $('#btnReset').addEventListener('click', () => clearSelection(true));

    /* 键盘 */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeAll(); return; }
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (embedded) { try { parent.document.getElementById('q').focus(); } catch {} }
        else el.search.focus();
      }
    });
  }

  /* ---------- 新增提示词相关 ---------- */

  function resultItems() {
    const text = $('#addResult').value;
    return String(text).split(/[\n,，、;；|]+/).map(s => s.trim()).filter(Boolean).map(en => ({
      en: norm(en), zh: zhLookup(en), miss: []
    }));
  }

  function collectAddItems() {
    return resultItems();
  }

  async function doTranslate() {
    const raw = $('#addInput').value.trim();
    if (!raw) { toast('请先输入中文或英文'); return; }
    let items = translateText(raw);
    const stat = $('#addTransStat');
    stat.textContent = '翻译中…';

    const missSegs = items.filter(it => it.miss && it.miss.length).map(it => it.miss.join(''));
    if (missSegs.length && $('#chkOnline').checked) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.miss || !it.miss.length) continue;
        try {
          const zh = it.miss.join('');
          const en = await onlineTranslate(zh);
          if (en) {
            it.en = normalizeEn((it.en + ' ' + en).trim());
            it.miss = [];
          }
        } catch (err) { /* 保持未识别 */ }
      }
    }
    items = items.filter(it => it.en);
    $('#addResult').value = items.map(it => it.en).join(', ');
    renderPreview(items, $('#addPreview'));
    const bad = items.filter(it => it.miss && it.miss.length);
    const unknownChars = [...new Set(bad.flatMap(it => it.miss))].join('、');
    stat.textContent = bad.length
      ? `${items.length - bad.length}/${items.length} 已翻译，未识别：${unknownChars}`
      : `已翻译 ${items.length} 项`;
    if (bad.length && !$('#chkOnline').checked) {
      toast('部分词条未收录，可勾选「联网翻译」或手动补全英文');
    }
  }

  try {
    window.__PG_EDIT__ = {
      PRESETS, CHARS, CUSTOM, tagText, parseTagText, applyCustom, saveCustom,
      openPresetEditor, savePresetEditor, deletePreset, resetPresets,
      openCharEditor, saveCharEditor, deleteChar, resolveOne, applyCharacter, removeCharacter, clearCharacter,
      saves: () => SAVES, saveCurrent, loadSave, deleteSave, deleteAllSaves, renderSaves,
      trSpan, trGet, trSet, queueTr, autoTrScan, openTrQuick, renderTrList, TRMEM, trPump, trFetchOne, trAllWords,
      applyTrToCustom, queueTrAllMissing, trOne, gTranslate, mmTranslate, comfyLoras, renderLoraList,
      comfyCfgGet: () => comfyCfg, openGen, comfyPing, comfyGenerate, comfyInject, defWorkflow,
      openGallery, galLoad, galRender, galAddFiles, galFromFile, galAutoSave, galFillMain,
      setListFromText, textToItems, commitOutput, initDragSort, initOutputEdit, initGallery,
      startSelRename, startWeightEdit, initSelTip,
      state, renderAll, renderSelected, renderGrid, setFold
    };
  } catch (e) { /* ignore */ }

  /* =====================================================================
     8.5 翻译记忆：自动翻译未译词 + 就地改译文 + 记忆管理
     ===================================================================== */

  /* 标签上的中文：有记忆/词库就显示，没有就显示待译记号（可点击去填） */
  function trSpan(en, zh) {
    const key = String(en || '').trim();
    if (!key) return '';
    const z = trGet(key) || (zh ? String(zh).trim() : '') || zhLookup(key);
    if (z) return `<span class="zh" data-tr="${esc(key)}" title="点一下改这个中文释义">(${esc(z)})</span>`;
    if (TRQ.seen.has(norm(key))) {
      return `<span class="zh tr-miss" data-tr="${esc(key)}" title="正在联网翻译…">(译中…)</span>`;
    }
    return `<span class="zh tr-miss" data-tr="${esc(key)}" title="还没有中文释义，点一下填写">(✎ 待译)</span>`;
  }

  const trSleep = ms => new Promise(r => setTimeout(r, ms));

  /* 取一个英文词的中文：先本地词库，再联网 */
  async function trFetchOne(word) {
    const w = bareToken(String(word || '')).replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!w) return '';
    const local = zhOf(w);
    if (local) return local;
    try {
      const t = await onlineTranslateToZh(w);
      const s = String(t || '').replace(/\s+/g, ' ').trim();
      if (!s) return '';
      if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(s)) return '';
      /* 原样吐回来 = 没翻出来（还全是英文），当成失败，别把英文当译文存下来 */
      const flat = x => String(x).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
      if (flat(s) === flat(w)) return '';
      if (!/[\u4e00-\u9fa5]/.test(s) && /[a-z]/i.test(w)) return '';
      return s;
    } catch (e) { return ''; }
  }

  /* 并发队列：同时 3 个词，每批间隔 120ms；单个词重试 2 轮，连续 8 个词全挂才收手 */
  const TRQ = { q: [], seen: new Set(), busy: false, fail: 0, ok: 0 };
  const TR_CONC = 3;
  let trUiTimer = null;

  function trPingUi() {
    clearTimeout(trUiTimer);
    trUiTimer = setTimeout(() => {
      renderGrid();
      renderSelected();
      const m = $('#modalTr');
      if (m && !m.hidden) renderTrList();
      const mp = $('#modalParse');
      if (mp && !mp.hidden && lastParsed) renderParsePreview(lastParsed.res);
    }, 260);
  }

  /* 翻到一个就立刻写回「自定义 / 已选 / 负面」并落盘，绝不停在待译 */
  function applyTrToCustom(k, zh) {
    if (!k || !zh) return;
    let hit = false;
    const fill = list => (list || []).forEach(t => {
      if (t && norm(t.en) === k && !(t.zh && String(t.zh).trim())) { t.zh = zh; hit = true; }
    });
    fill(state.custom);
    fill(state.sel);
    fill(state.neg);
    if (hit) { try { save(); } catch (e) { /* ignore */ } }
  }

  function queueTr(list) {
    if (!state.autoTr) return;
    const arr = Array.isArray(list) ? list : [list];
    let added = 0;
    arr.forEach(x => {
      const en = String(x || '').trim();
      if (!en) return;
      const k = norm(bareToken(en));
      if (!k || TRQ.seen.has(k)) return;
      if (k.split(/\s+/).length > 9) return;
      if (trGet(k) || zhOf(k)) return;
      if (TRQ.seen.has(k)) return;
      TRQ.q.push(k); TRQ.seen.add(k); added++;
    });
    if (added) trPump();
  }

  async function trPump() {
    if (TRQ.busy || !state.autoTr) return;
    TRQ.busy = true;
    try {
      while (TRQ.q.length) {
        const batch = TRQ.q.splice(0, TR_CONC);
        await Promise.all(batch.map(k => trOne(k)));
        if (!TRQ.q.length) break;
        await trSleep(120);
      }
    } finally {
      TRQ.busy = false;
      trPingUi();
      if (TRQ.ok) {
        const n = TRQ.ok;
        TRQ.ok = 0;
        toast('自动翻译完成：' + n + ' 个词已存进自定义');
      }
    }
  }

  async function trOne(k) {
    if (trGet(k) || zhOf(k)) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      const zh = await trFetchOne(k);
      if (zh) {
        trSet(k, zh, false);
        applyTrToCustom(k, zh);
        TRQ.fail = 0;
        trPingUi();
        return;
      }
      await trSleep(160 + attempt * 200);
    }
    TRQ.fail++;
    if (TRQ.fail >= 8) {
      TRQ.q.length = 0;
      toast('联网翻译暂时连不上，先停一下');
    }
  }

  /* 一次性把全库还没有中文的词排进队（后台慢慢翻，不挡操作） */
  function queueTrAllMissing() {
    if (!state.autoTr) return;
    const out = [];
    CATS.forEach(c => (c.tags || []).forEach(t => { if (!t.zh) out.push(t.en); }));
    [].concat(state.sel, state.neg, state.custom).forEach(t => { if (t && !t.zh) out.push(t.en); });
    if (out.length) queueTr(out);
  }

  /* 画面上可见、但还没有中文的标签，每次最多补 24 个 */
  function autoTrScan() {
    if (!state.autoTr) return;
    const box = el.grid;
    if (!box) return;
    const out = [];
    const miss = box.querySelectorAll('.zh.tr-miss[data-tr]');
    for (let i = 0; i < miss.length && out.length < 24; i++) out.push(miss[i].getAttribute('data-tr'));
    if (!state.showZh) {
      const chips = box.querySelectorAll('.chip[data-en]');
      for (let i = 0; i < chips.length && out.length < 24; i++) out.push(chips[i].getAttribute('data-en'));
    }
    if (out.length) queueTr(out);
  }

  /* ---------- 就地改译文 ---------- */
  let trQuickEn = '';
  function openTrQuick(en) {
    en = String(en || '').trim();
    if (!en) return;
    trQuickEn = en;
    const rec = TRMEM.get(norm(en));
    $('#trPopupEn').textContent = en;
    const inp = $('#trPopupIn');
    inp.value = (rec && rec.zh) || zhLookup(en) || '';
    $('#trPopupDel').hidden = !(rec && rec.zh);
    $('#trPopup').hidden = false;
    inp.focus(); inp.select();
  }
  function closeTrQuick() { $('#trPopup').hidden = true; trQuickEn = ''; }
  function saveTrQuick() {
    if (!trQuickEn) return;
    const v = $('#trPopupIn').value.trim();
    const en = trQuickEn;
    trSet(en, v, true);
    closeTrQuick();
    trPingUi();
    toast(v ? '已记住：' + en + ' → ' + v : '已清掉这条释义');
  }

  /* ---------- 记忆管理 ---------- */
  function trAllWords() {
    const map = new Map();
    CATS.forEach(c => c.tags.forEach(t => { const k = norm(t.en); if (k && !map.has(k)) map.set(k, t.en); }));
    state.custom.forEach(c => { const k = norm(c.en); if (k && !map.has(k)) map.set(k, c.en); });
    [].concat(state.sel, state.neg).forEach(t => { const k = norm(t.en); if (k && !map.has(k)) map.set(k, t.en); });
    TRMEM.forEach((v, k) => { if (!map.has(k)) map.set(k, k); });
    return Array.from(map.values());
  }

  function renderTrList() {
    const box = $('#trList');
    if (!box) return;
    const q = norm($('#trSearch').value.trim());
    const onlyMiss = $('#trOnlyMiss').checked;
    const all = $('#trAll').checked;
    const words = trAllWords();
    $('#trStat').textContent = '已记忆 ' + TRMEM.size + ' 条 · 候选词 ' + words.length + ' 个';

    const mine = new Set();
    [].concat(state.sel, state.neg, state.custom).forEach(t => mine.add(norm(t.en)));

    const rows = [];
    words.forEach(en => {
      const k = norm(en);
      const rec = TRMEM.get(k);
      const zh = (rec && rec.zh) || zhLookup(en) || '';
      if (!all && !rec && !mine.has(k)) return;
      if (onlyMiss && zh) return;
      if (q && !norm(en).includes(q) && !norm(zh).includes(q)) return;
      rows.push({ en: en, zh: zh, manual: !!(rec && rec.manual), auto: !!(rec && !rec.manual) });
    });
    rows.sort((a, b) => (b.manual ? 1 : 0) - (a.manual ? 1 : 0) || a.en.localeCompare(b.en));
    const shown = rows.slice(0, 800);
    if (!shown.length) {
      box.innerHTML = '<div class="tr-empty">这里空着 —— 关掉「只看未翻译」，或者先粘贴一段提示词做逆向识别</div>';
      return;
    }
    box.innerHTML = shown.map(r => `
      <div class="tr-row" data-en="${esc(r.en)}">
        <span class="en" title="${esc(r.en)}">${esc(r.en)}</span>
        <span class="src${r.manual ? ' manual' : ''}">${r.manual ? '手动' : (r.auto ? '自动' : '词库')}</span>
        <input value="${esc(r.zh)}" placeholder="填中文释义…" spellcheck="false">
        <button class="mini" data-act="trsave" title="保存这条">存</button>
      </div>`).join('');
  }

  function autoTrAll() {
    const miss = trAllWords().filter(en => !trGet(en) && !zhOf(en));
    if (!miss.length) { toast('没有需要翻的词了'); return; }
    TRQ.seen = new Set();
    TRQ.q.length = 0;
    queueTr(miss);
    toast('开始自动翻译 ' + miss.length + ' 个词，慢慢来…');
    setTimeout(renderTrList, 400);
  }

  /* =====================================================================
     8.6 本机 ComfyUI 生图
     ===================================================================== */

  const COMFY_KEY = 'pg_comfy_v1';
  /* 本机 ComfyUI 不带 CORS 头，file:// 页面直连会被浏览器拦掉，
     所以默认走 comfy-proxy.mjs（启动ComfyUI代理.bat 拉起来的那个）。 */
  const COMFY_PROXY = 'http://127.0.0.1:8199';
  const COMFY_DIRECT = 'http://127.0.0.1:8188';
  const comfyCfg = {
    base: COMFY_PROXY, ckpt: '', steps: 26, cfg: 7,
    mode: '', unet: '', pairedUnet: '', weightDtype: 'default', clip: '', clipType: '', vae: '',
    sampler: 'euler_ancestral', scheduler: 'normal', width: 832, height: 1216,
    batch: 1, neg: '', workflow: '', loras: []
  };
  let comfyOk = false;
  let genBusy = false;

  function comfyUrl() { return String(comfyCfg.base || '').trim().replace(/\/+$/, ''); }

  async function comfyFetch(path, opts, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 25000);
    try {
      return await fetch(comfyUrl() + path, Object.assign({ signal: ctl.signal }, opts || {}));
    } finally { clearTimeout(t); }
  }

  function loadComfyCfg() {
    try {
      const d = JSON.parse(localStorage.getItem(COMFY_KEY) || 'null');
      if (d && typeof d === 'object') Object.keys(comfyCfg).forEach(k => { if (d[k] !== undefined) comfyCfg[k] = d[k]; });
    } catch (e) { /* ignore */ }
    /* 老版本存的是 8188 直连，浏览器会 CORS 失败 —— 自动换成代理地址 */
    if (!comfyCfg.base || /^https?:\/\/127\.0\.0\.1:8188\/?$/.test(String(comfyCfg.base))) comfyCfg.base = COMFY_PROXY;
    if (!comfyCfg.weightDtype) comfyCfg.weightDtype = 'default';
    syncComfyForm();
  }
  let comfySaveT = null;
  function saveComfyCfg() {
    clearTimeout(comfySaveT);
    comfySaveT = setTimeout(() => {
      try { localStorage.setItem(COMFY_KEY, JSON.stringify(comfyCfg)); } catch (e) { /* ignore */ }
    }, 240);
  }

  function syncComfyForm() {
    const set = (sel, v) => { const n = $(sel); if (n) n.value = v; };
    set('#genBase', comfyCfg.base);
    set('#genW', comfyCfg.width);
    set('#genH', comfyCfg.height);
    set('#genSteps', comfyCfg.steps);
    set('#genCfg', comfyCfg.cfg);
    set('#genBatch', comfyCfg.batch);
    set('#genNeg', comfyCfg.neg || '');
    set('#genWf', comfyCfg.workflow || '');
    const sz = $('#genSize');
    if (sz) {
      const key = comfyCfg.width + 'x' + comfyCfg.height;
      const has = Array.prototype.some.call(sz.options, o => o.value === key);
      sz.value = has ? key : '';
    }
    fillComfySelects();
    renderLoraList();
  }

  function fillComfySelects() {
    const sp = $('#genSampler'), sc = $('#genSched'), ck = $('#genCkpt');
    const common = ['euler', 'euler_ancestral', 'heun', 'dpm_2', 'dpm_2_ancestral',
      'lms', 'dpmpp_2m', 'dpmpp_2m_sde', 'dpmpp_sde', 'dpmpp_3m_sde', 'dpm_fast', 'ddim', 'uni_pc'];
    const scheds = ['normal', 'karras', 'exponential', 'sgm_uniform', 'simple', 'ddim_uniform', 'beta'];
    if (sp && !sp.options.length) {
      sp.innerHTML = common.map(s => `<option value="${s}">${s}</option>`).join('');
    }
    if (sp) sp.value = comfyCfg.sampler || 'euler_ancestral';
    if (sc && !sc.options.length) {
      sc.innerHTML = scheds.map(s => `<option value="${s}">${s}</option>`).join('');
    }
    if (sc) sc.value = comfyCfg.scheduler || 'normal';
    if (ck && !ck.options.length) ck.innerHTML = '<option value="">（点刷新读取模型）</option>';
    if (ck && comfyCfg.ckpt) {
      const has = Array.prototype.some.call(ck.options, o => o.value === comfyCfg.ckpt);
      if (has) ck.value = comfyCfg.ckpt;
    }
  }

  function setGenStatus(text, kind) {
    const box = $('#genStatus');
    if (!box) return;
    box.querySelector('.gen-dot').className = 'gen-dot ' + (kind || '');
    box.querySelector('span:last-child').textContent = text;
  }

  async function probeBase(base) {
    const url = String(base).replace(/\/+$/, '');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch(url + '/system_stats', { signal: ctl.signal, cache: 'no-store' });
      if (r.status === 502) {
        let info = null;
        try { info = await r.json(); } catch (e) { /* ignore */ }
        if (info && info.proxy) throw new Error('UPSTREAM_DOWN|' + (info.error || 'ComfyUI 没响应'));
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  /* 把失败原因说成人话：三种情况分别是 代理没开 / ComfyUI 没开 / 浏览器拦了 */
  async function explainComfyFailure(errors) {
    const list = errors || [];
    for (let i = 0; i < list.length; i++) {
      const msg = String(list[i].message || '');
      if (msg.indexOf('UPSTREAM_DOWN|') === 0) {
        return '代理在跑，但 ComfyUI（127.0.0.1:8188）没响应 —— 先把 Comfy Desktop 开起来';
      }
    }
    // 探测代理自检口，判断是代理没开还是浏览器拦截
    try {
      const r = await fetch(COMFY_PROXY + '/__proxy/health', { cache: 'no-store' });
      const d = await r.json();
      if (d && d.proxy) {
        return d.upstreamOk
          ? '代理正常，但页面被浏览器拦住了 —— 换个浏览器或用桌面版打开试试'
          : '代理在跑，但 ComfyUI（127.0.0.1:8188）没响应 —— 先把 Comfy Desktop 开起来';
      }
    } catch (e) { /* 代理确实没开 */ }
    return '代理没在跑 —— 双击桌面上的「启动ComfyUI代理.bat」，看到「已启动」后点这里重试';
  }

  async function comfyPing(quiet) {
    const tried = [];
    const list = [comfyUrl()];
    [COMFY_PROXY, COMFY_DIRECT].forEach(b => { if (list.indexOf(b) < 0) list.push(b); });
    const errors = [];
    for (let k = 0; k < list.length; k++) {
      const base = list[k];
      try {
        const d = await probeBase(base);
        comfyOk = true;
        if (base !== comfyUrl()) {
          comfyCfg.base = base;
          saveComfyCfg();
          const inp = $('#genBase'); if (inp) inp.value = base;
        }
        const v = (d && d.system && (d.system.comfyui_version || d.system.python_version)) || '';
        setGenStatus('已连接 ' + base + (v ? ' · ' + v : ''), 'ok');
        if (k > 0 && !quiet) toast('已自动切到 ' + base);
        return true;
      } catch (e) { tried.push(base); errors.push(e); }
    }
    comfyOk = false;
    const why = await explainComfyFailure(errors);
    setGenStatus(why + '（点这行重试）', 'bad');
    if (!quiet) toast(why);
    return false;
  }

  function bindComfyStatusClick() {
    const box = $('#genStatus');
    if (!box || box._pgBound) return;
    box._pgBound = true;
    box.style.cursor = 'pointer';
    box.title = '点这里重新检测连接';
    box.addEventListener('click', () => {
      if (typeof comfyPing === 'function') comfyPing(false);
    });
  }

  const CLIP_TYPES_FALLBACK = ['stable_diffusion', 'sdxl', 'sd3', 'flux', 'qwen_image',
    'hunyuan_image', 'wan', 'hidream', 'chroma', 'lumina2', 'cosmos', 'pixart'];

  async function comfyObjectInfo(node) {
    const r = await comfyFetch('/object_info/' + node, {}, 15000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const req = (((d || {})[node] || {}).input || {}).required || {};
    const out = {};
    Object.keys(req).forEach(k => {
      const v = req[k] && req[k][0];
      out[k] = Array.isArray(v) ? v.slice() : null;
    });
    return out;
  }

  function pickValue(list, cur) {
    if (!list || !list.length) return '';
    return list.indexOf(cur) >= 0 ? cur : list[0];
  }

  function fillSel(sel, list, cur) {
    const n = $(sel);
    if (!n || !list || !list.length) return cur;
    n.innerHTML = list.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    const v = pickValue(list, cur);
    n.value = v;
    return v;
  }

  function familyOf(name) {
    const n = String(name || '').toLowerCase();
    if (n.indexOf('anima') >= 0) return 'anima';
    if (n.indexOf('qwen') >= 0) return 'qwen';
    if (n.indexOf('pony') >= 0) return 'pony';
    if (n.indexOf('flux') >= 0) return 'flux';
    if (n.indexOf('sdxl') >= 0) return 'sdxl';
    return 'generic';
  }

  /* 按底模家族猜文本编码器 / VAE：anima 配 qwen_3_06b + qwen_image_vae，
     qwen_image_2.1 配 pe_t2i + 2.1_vae。猜错会报 mat1/mat2 维度错或 VAE 通道错。 */
  function pickForFamily(list, family, kind) {
    let best = '', bestScore = -1e9;
    (list || []).forEach(name => {
      const n = String(name).toLowerCase();
      let sc = 0;
      if (family === 'anima') {
        if (kind === 'clip') {
          if (n.indexOf('qwen_3') >= 0 || n.indexOf('06b') >= 0) sc += 8;
          if (n.indexOf('pe_') >= 0) sc -= 8;
          if (n.indexOf('qwen_image_2.1') >= 0) sc -= 4;
          if (n.indexOf('t2i') >= 0) sc += 2;
          if (n.indexOf('i2i') >= 0) sc -= 1;
          if (n.indexOf('base') >= 0) sc += 1;
        } else {
          if (n.indexOf('qwen_image_vae') >= 0) sc += 6;
          if (n.indexOf('2.1_vae') >= 0) sc -= 5;
        }
      } else if (family === 'qwen') {
        if (kind === 'clip') {
          if (n.indexOf('pe_t2i') >= 0) sc += 8;
          if (n.indexOf('2.1') >= 0) sc += 3;
          if (n.indexOf('pe_i2i') >= 0) sc -= 2;
          if (n.indexOf('qwen3vl') >= 0) sc -= 3;
        } else {
          if (n.indexOf('2.1_vae') >= 0) sc += 6;
          if (n.indexOf('qwen_image_vae') >= 0) sc += 1;
        }
      }
      sc -= n.length * 0.01;
      if (sc > bestScore) { bestScore = sc; best = name; }
    });
    return best;
  }

  function applyUnetBox() {
    const box = $('#genUnetBox');
    if (!box) return;
    box.setAttribute('data-on', comfyCfg.mode === 'unet' ? '1' : '0');
    const hint = $('#genSideHint');
    if (hint) hint.textContent = comfyCfg.mode === 'unet' ? 'UNET 分离加载' : '出图会固定出现在这一栏';
  }

  async function comfyCkpts() {
    const sel = $('#genCkpt');
    let ckpts = [];
    try { ckpts = (await comfyObjectInfo('CheckpointLoaderSimple')).ckpt_name || []; } catch (e) { }
    if (ckpts.length) {
      comfyCfg.mode = 'ckpt';
      comfyCfg.ckpt = pickValue(ckpts, comfyCfg.ckpt);
      if (sel) { sel.innerHTML = ckpts.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join(''); sel.value = comfyCfg.ckpt; }
      applyUnetBox();
      saveComfyCfg();
      return true;
    }
    /* 没有整合包模型：按 UNET / CLIP / VAE 分离加载 */
    try {
      const u = await comfyObjectInfo('UNETLoader');
      const c = await comfyObjectInfo('CLIPLoader');
      const v = await comfyObjectInfo('VAELoader');
      const unets = u.unet_name || [];
      if (!unets.length) throw new Error('diffusion_models 里也没有模型');
      comfyCfg.mode = 'unet';
      comfyCfg.ckpt = '';
      comfyCfg.unet = pickValue(unets, comfyCfg.unet);
      if (sel) { sel.innerHTML = unets.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join(''); sel.value = comfyCfg.unet; }
      const clips = c.clip_name || [];
      const vaes = v.vae_name || [];
      const fam = familyOf(comfyCfg.unet);
      if (comfyCfg.pairedUnet !== comfyCfg.unet) {
        const gc = pickForFamily(clips, fam, 'clip');
        const gv = pickForFamily(vaes, fam, 'vae');
        if (gc) comfyCfg.clip = gc;
        if (gv) comfyCfg.vae = gv;
        comfyCfg.pairedUnet = comfyCfg.unet;
      }
      comfyCfg.clip = fillSel('#genClip', clips, comfyCfg.clip);
      comfyCfg.clipType = fillSel('#genClipType', (c.type && c.type.length ? c.type : CLIP_TYPES_FALLBACK), comfyCfg.clipType || 'qwen_image');
      comfyCfg.vae = fillSel('#genVae', vaes, comfyCfg.vae);
      applyUnetBox();
      applyUnetBox();
      saveComfyCfg();
      return true;
    } catch (e) {
      if (sel && !sel.options.length) sel.innerHTML = '<option value="">（读取模型失败）</option>';
      toast('读不到模型列表：' + (e && e.message || '连不上 ComfyUI'));
      return false;
    }
  }

  async function comfyEnums() {
    try {
      const r = await comfyFetch('/object_info/KSampler', {}, 12000);
      if (!r.ok) return;
      const d = await r.json();
      const inp = (((d || {}).KSampler || {}).input || {}).required || {};
      const sp = $('#genSampler'), sc = $('#genSched');
      const ss = inp.sampler_name && inp.sampler_name[0];
      if (Array.isArray(ss) && ss.length && sp) {
        sp.innerHTML = ss.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
        sp.value = comfyCfg.sampler;
      }
      const sd = inp.scheduler && inp.scheduler[0];
      if (Array.isArray(sd) && sd.length && sc) {
        sc.innerHTML = sd.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
        sc.value = comfyCfg.scheduler;
      }
    } catch (e) { /* 用内置列表 */ }
  }

  let comfyLoraList = [];

  async function comfyLoras() {
    const sel = $('#genLoraSel');
    try {
      const r = await comfyFetch('/object_info/LoraLoader', {}, 12000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      const req = (((d || {}).LoraLoader || {}).input || {}).required || {};
      const arr = (req.lora_name && req.lora_name[0]) || [];
      if (!Array.isArray(arr)) throw new Error('没有 LoRA 目录');
      comfyLoraList = arr;
      if (sel) {
        sel.innerHTML = arr.length
          ? arr.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('')
          : '<option value="">（models/loras 里没有文件）</option>';
      }
      renderLoraList();
      return true;
    } catch (e) {
      if (sel && !sel.options.length) sel.innerHTML = '<option value="">（读取 LoRA 失败）</option>';
      return false;
    }
  }

  function renderLoraList() {
    const box = $('#genLoraList');
    if (!box) return;
    const ls = comfyCfg.loras || [];
    box.innerHTML = ls.map((l, i) =>
      `<span class="lora-chip" title="${esc(l.name)}">
         <b>${esc(l.name)}</b>
         <input type="number" step="0.05" min="-3" max="3" value="${l.w != null ? l.w : 1}" data-w="${i}">
         <span class="x" data-del="${i}" title="移除">×</span>
       </span>`).join('');
  }

  function defWorkflow(pos, neg) {
    const unetMode = comfyCfg.mode === 'unet';
    const wf = {};
    let clipRef = ['4', 1];
    let vaeRef = ['4', 2];
    if (unetMode) {
      wf['4'] = { class_type: 'UNETLoader', inputs: {
        unet_name: comfyCfg.unet || '', weight_dtype: comfyCfg.weightDtype || 'default' } };
      wf['11'] = { class_type: 'CLIPLoader', inputs: {
        clip_name: comfyCfg.clip || '', type: comfyCfg.clipType || 'qwen_image' } };
      wf['12'] = { class_type: 'VAELoader', inputs: { vae_name: comfyCfg.vae || '' } };
      clipRef = ['11', 0];
      vaeRef = ['12', 0];
    } else {
      wf['4'] = { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: comfyCfg.ckpt || '' } };
    }
    wf['3'] = { class_type: 'KSampler', inputs: {
      seed: 0, steps: comfyCfg.steps, cfg: comfyCfg.cfg,
      sampler_name: comfyCfg.sampler, scheduler: comfyCfg.scheduler, denoise: 1,
      model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } };
    wf['5'] = { class_type: 'EmptyLatentImage', inputs: {
      width: comfyCfg.width, height: comfyCfg.height, batch_size: comfyCfg.batch } };
    wf['6'] = { class_type: 'CLIPTextEncode', inputs: { text: pos, clip: clipRef } };
    wf['7'] = { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: clipRef } };
    wf['8'] = { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: vaeRef } };
    wf['9'] = { class_type: 'SaveImage', inputs: { filename_prefix: 'pg_forge', images: ['8', 0] } };
    return wf;
  }

  /* 把提示词和参数塞进工作流：顺着 KSampler 的 positive/negative 连线递归找 CLIPTextEncode */
  function comfyInject(wf, o) {
    const nodes = {};
    Object.keys(wf || {}).forEach(k => {
      const n = wf[k];
      if (n && typeof n === 'object' && n.class_type) nodes[k] = n;
    });
    const ids = Object.keys(nodes);
    const byClass = re => ids.filter(k => re.test(String(nodes[k].class_type || '')));
    const linkId = v => (Array.isArray(v) ? String(v[0]) : '');

    function findText(id, depth) {
      if (!id || depth > 14) return '';
      const n = nodes[id];
      if (!n) return '';
      const ct = String(n.class_type || '');
      if (/CLIPTextEncode|TextEncodeQwenImageEdit|T5TextEncode|CLIPTextEncodeSDXL/i.test(ct)) return id;
      const ins = n.inputs || {};
      const keys = ['conditioning', 'conditioning_1', 'conditioning_2', 'conditioning_to', 'conditioning_from'];
      for (const key of keys) {
        const r = findText(linkId(ins[key]), depth + 1);
        if (r) return r;
      }
      return '';
    }

    const ks = byClass(/KSampler|SamplerCustom/i);
    let posId = '', negId = '';
    if (ks.length) {
      const ins = nodes[ks[0]].inputs || {};
      posId = findText(linkId(ins.positive), 0);
      negId = findText(linkId(ins.negative), 0);
    }
    if (!posId || !negId) {
      const clips = byClass(/CLIPTextEncode/i);
      if (!posId) posId = clips[0] || '';
      if (!negId) negId = clips.find(k => k !== posId) || '';
    }
    if (posId) nodes[posId].inputs = Object.assign({}, nodes[posId].inputs, { text: o.pos });
    if (negId) nodes[negId].inputs = Object.assign({}, nodes[negId].inputs, { text: o.neg });

    const seed = Math.floor(Math.random() * 1e15);
    ks.forEach(k => {
      const i = nodes[k].inputs = nodes[k].inputs || {};
      if ('noise_seed' in i) i.noise_seed = seed;
      if ('seed' in i || !('noise_seed' in i)) i.seed = seed;
      if ('steps' in i) i.steps = o.steps;
      if ('cfg' in i) i.cfg = o.cfg;
      if ('sampler_name' in i) i.sampler_name = o.sampler;
      if ('scheduler' in i) i.scheduler = o.scheduler;
      if ('denoise' in i && !(i.denoise < 1)) i.denoise = 1;
    });

    byClass(/CheckpointLoaderSimple|CheckpointLoader|UNETLoader|Loader/i).forEach(k => {
      const i = nodes[k].inputs = nodes[k].inputs || {};
      const ct = String(nodes[k].class_type || '');
      if (o.ckpt && /CheckpointLoader/i.test(ct) && 'ckpt_name' in i) i.ckpt_name = o.ckpt;
    });

    byClass(/EmptyLatentImage|EmptySD3LatentImage|EmptyLatent/i).forEach(k => {
      const i = nodes[k].inputs = nodes[k].inputs || {};
      if ('width' in i) i.width = o.width;
      if ('height' in i) i.height = o.height;
      if ('batch_size' in i) i.batch_size = o.batch;
    });

    byClass(/SaveImage/i).forEach(k => {
      const i = nodes[k].inputs = nodes[k].inputs || {};
      if ('filename_prefix' in i) i.filename_prefix = 'pg_forge';
    });

    /* ---- LoRA：在模型加载节点后面串 LoraLoader，再把下游的 MODEL/CLIP 引用接到链尾 ---- */
    const loras = (o.loras || []).filter(l => l && l.name);
    if (loras.length) {
      const pick = re => Object.keys(wf).filter(k =>
        wf[k] && re.test(String(wf[k].class_type || '')));
      let modelRef = null, clipRef = null;
      const ck = pick(/CheckpointLoader/i);
      if (ck.length) { modelRef = [ck[0], 0]; clipRef = [ck[0], 1]; }
      if (!modelRef) {
        const un = pick(/UNETLoader|DiffusionModelLoader/i);
        if (un.length) modelRef = [un[0], 0];
      }
      if (!clipRef) {
        const cl = pick(/CLIPLoader|DualCLIPLoader/i);
        if (cl.length) clipRef = [cl[0], 0];
      }
      if (modelRef || clipRef) {
        const oldKeys = Object.keys(wf);
        const srcModel = modelRef ? modelRef.slice() : null;
        const srcClip = clipRef ? clipRef.slice() : null;
        let next = 1;
        oldKeys.forEach(k => { const n = +k; if (isFinite(n) && n >= next) next = n + 1; });
        loras.forEach(l => {
          const id = String(next++);
          let w = (l.w === undefined || l.w === null || l.w === '') ? 1 : +l.w;
          if (!isFinite(w)) w = 1;
          wf[id] = { class_type: 'LoraLoader', inputs: {
            lora_name: String(l.name),
            strength_model: w,
            strength_clip: w,
            model: modelRef,
            clip: clipRef
          } };
          modelRef = [id, 0];
          clipRef = [id, 1];
        });
        const hit = (v, ref) => Array.isArray(v) && String(v[0]) === String(ref[0]) && +v[1] === ref[1];
        oldKeys.forEach(k => {
          const ins = (wf[k] || {}).inputs;
          if (!ins) return;
          Object.keys(ins).forEach(key => {
            const v = ins[key];
            if (srcModel && hit(v, srcModel) && modelRef) ins[key] = modelRef;
            else if (srcClip && hit(v, srcClip) && clipRef) ins[key] = clipRef;
          });
        });
      }
    }

    if (!posId && !negId && !ks.length) throw new Error('这个工作流里没找到能写提示词的节点');
    return wf;
  }

  function genParseWorkflow() {
    const raw = ($('#genWf').value || '').trim();
    if (!raw) return null;
    let d;
    try { d = JSON.parse(raw); } catch (e) { throw new Error('工作流 JSON 解析失败：' + e.message); }
    if (d && Array.isArray(d.nodes)) {
      throw new Error('这是界面格式，请在 ComfyUI 里用「保存（API 格式）」导出');
    }
    if (!d || typeof d !== 'object') throw new Error('工作流内容不是对象');
    return d;
  }

  function collectImages(outputs) {
    const out = [];
    Object.keys(outputs || {}).forEach(nid => {
      const o = outputs[nid] || {};
      ['images', 'gifs'].forEach(key => {
        const arr = o[key];
        if (!Array.isArray(arr)) return;
        arr.forEach(im => {
          if (!im || !im.filename) return;
          out.push('/view?filename=' + encodeURIComponent(im.filename) +
            '&subfolder=' + encodeURIComponent(im.subfolder || '') +
            '&type=' + encodeURIComponent(im.type || 'output'));
        });
      });
    });
    return out;
  }

  function genRender(urls) {
    const box = $('#genImgs');
    if (!box) return;
    if (!urls.length) {
      box.innerHTML = '<div class="gen-empty"><div class="big">🖼</div>' +
        '<div class="ph">这里是出图的位置</div>' +
        '<div>点左边「生成」，结果会固定落在这一栏，不再把参数挤变形</div></div>';
      return;
    }
    box.innerHTML = urls.map(u => {
      const full = comfyUrl() + u;
      return `<a href="${esc(full)}" target="_blank" rel="noopener" title="点开原图">
        <img src="${esc(full)}" alt="生成结果" loading="lazy"></a>`;
    }).join('');
  }

  async function comfyGenerate() {
    if (genBusy) return;
    const pos = ($('#genPos').value || '').trim();
    if (!pos) { toast('正向提示词是空的'); return; }
    const neg = ($('#genNeg').value || '').trim();
    comfyCfg.neg = neg;
    genBusy = true;
    const btn = $('#btnGenRun');
    if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
    setGenStatus('提交任务…', 'wait');
    try {
      if (!comfyOk && !(await comfyPing(true))) throw new Error('ComfyUI 未连接');
      if (!comfyCfg.ckpt && !comfyCfg.unet) await comfyCkpts();
      const o = {
        pos: pos, neg: neg, steps: +comfyCfg.steps || 26, cfg: +comfyCfg.cfg || 7,
        sampler: comfyCfg.sampler, scheduler: comfyCfg.scheduler,
        width: +comfyCfg.width || 832, height: +comfyCfg.height || 1216,
        batch: Math.max(1, Math.min(8, +comfyCfg.batch || 1)), ckpt: comfyCfg.ckpt,
        mode: comfyCfg.mode, unet: comfyCfg.unet, clip: comfyCfg.clip, vae: comfyCfg.vae,
        loras: (comfyCfg.loras || []).slice()
      };
      let wf = genParseWorkflow();
      if (!wf) {
        if (!o.ckpt && comfyCfg.mode !== 'unet') throw new Error('没有可用模型，点「刷新」选一个');
        wf = defWorkflow(pos, neg);
      }
      wf = comfyInject(wf, o);

      const r = await comfyFetch('/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: wf, client_id: 'pgforge-' + Date.now() })
      }, 30000);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) {
        let msg = (d && d.error && (d.error.message || d.error.type)) || ('HTTP ' + r.status);
        if (d && d.node_errors) {
          const first = Object.keys(d.node_errors)[0];
          const ne = d.node_errors[first];
          if (ne && ne.errors && ne.errors[0]) msg += '：' + (ne.errors[0].message || '') + '（节点 ' + first + '）';
        }
        throw new Error(msg);
      }
      const pid = d.prompt_id;
      if (!pid) throw new Error('没有拿到任务号');
      setGenStatus('排队中…', 'wait');

      const started = Date.now();
      let urls = [];
      while (Date.now() - started < 8 * 60 * 1000) {
        await trSleep(900);
        let h;
        try {
          const hr = await comfyFetch('/history/' + pid, {}, 15000);
          h = await hr.json();
        } catch (e) { continue; }
        const job = h && h[pid];
        if (!job) {
          const secs = Math.round((Date.now() - started) / 1000);
          setGenStatus('生成中… ' + secs + 's', 'wait');
          continue;
        }
        if (job.status && job.status.status_str === 'error') {
          throw new Error('ComfyUI 执行出错，看它的控制台');
        }
        urls = collectImages(job.outputs);
        if (urls.length) break;
        if (job.status && job.status.completed) break;
      }
      if (!urls.length) throw new Error('等太久没有出图，去看看 ComfyUI 的队列');
      genRender(urls);
      try { galAutoSave(urls, { pos: pos, neg: neg, model: comfyCfg.unet || comfyCfg.ckpt || '', loras: (comfyCfg.loras || []).slice() }); } catch (e) { /* 存档失败不影响出图 */ }
      setGenStatus('出图完成 · ' + urls.length + ' 张', 'ok');
      toast('出图完成，共 ' + urls.length + ' 张');
    } catch (e) {
      const m = e && e.name === 'AbortError' ? '请求超时' : (e && e.message || '未知错误');
      setGenStatus('失败：' + m, 'bad');
      toast('生图失败：' + m);
    } finally {
      genBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '生成'; }
    }
  }

  function openGen() {
    openModal('modalGen');
    if (!$('#genPos').value.trim()) genSyncPrompt();
    fillComfySelects();
    renderLoraList();
    if (!comfyOk) comfyPing(true).then(ok => { if (ok) { comfyCkpts(); comfyEnums(); comfyLoras(); } });
    else {
      if (!comfyCfg.ckpt && !comfyCfg.unet) comfyCkpts();
      comfyEnums(); comfyLoras();
    }
  }

  function genSyncPrompt() {
    const pos = buildText(state.sel).trim();
    $('#genPos').value = pos;
    $('#genNeg').value = buildText(state.neg).trim();
    /* 提示词里写的 <lora:名字:权重> 顺手收进 LoRA 列表 */
    const found = [];
    String(pos).replace(/<lora:([^:>]+):(-?[0-9.]+)>/gi, (m, n, w) => {
      found.push({ name: String(n).trim(), w: +w || 1 });
      return m;
    });
    if (found.length) {
      comfyCfg.loras = comfyCfg.loras || [];
      let add = 0;
      found.forEach(f => {
        const ex = comfyCfg.loras.find(l => l.name === f.name);
        if (ex) ex.w = f.w;
        else { comfyCfg.loras.push(f); add++; }
      });
      if (add) { saveComfyCfg(); renderLoraList(); toast('从提示词里认出 ' + add + ' 个 LoRA'); }
    }
    toast('已同步当前提示词');
  }

  /* ---------- 统一绑定 ---------- */
  function bindExtra() {
    /* 生图入口 */
    const openers = ['#btnGen', '#btnGenQuick'];
    openers.forEach(sel => {
      const b = $(sel);
      if (b) b.addEventListener('click', openGen);
    });

    const on = (sel, ev, fn) => { const n = $(sel); if (n) n.addEventListener(ev, fn); };

    on('#btnGenPing', 'click', async () => {
      setGenStatus('连接中…', 'wait');
      if (await comfyPing()) { await comfyCkpts(); await comfyEnums(); }
    });
    on('#btnGenCkpt', 'click', async () => { await comfyCkpts(); });
    on('#btnGenRun', 'click', comfyGenerate);
    on('#btnGenSync', 'click', genSyncPrompt);

    on('#genBase', 'change', () => { comfyCfg.base = $('#genBase').value.trim(); comfyOk = false; saveComfyCfg(); comfyPing(true); });
    on('#genCkpt', 'change', () => { comfyCfg.ckpt = $('#genCkpt').value; saveComfyCfg(); });
    on('#genSampler', 'change', () => { comfyCfg.sampler = $('#genSampler').value; saveComfyCfg(); });
    on('#genSched', 'change', () => { comfyCfg.scheduler = $('#genSched').value; saveComfyCfg(); });
    on('#genSteps', 'change', () => { comfyCfg.steps = Math.max(1, Math.min(200, +$('#genSteps').value || 26)); saveComfyCfg(); });
    on('#genCfg', 'change', () => { comfyCfg.cfg = Math.max(0, Math.min(40, +$('#genCfg').value || 7)); saveComfyCfg(); });
    on('#genW', 'change', () => { comfyCfg.width = Math.max(64, Math.min(4096, +$('#genW').value || 832)); saveComfyCfg(); });
    on('#genH', 'change', () => { comfyCfg.height = Math.max(64, Math.min(4096, +$('#genH').value || 1216)); saveComfyCfg(); });
    on('#genBatch', 'change', () => { comfyCfg.batch = Math.max(1, Math.min(8, +$('#genBatch').value || 1)); saveComfyCfg(); });
    on('#genSize', 'change', () => {
      const v = $('#genSize').value;
      if (!v) return;
      const p = v.split('x');
      comfyCfg.width = +p[0]; comfyCfg.height = +p[1];
      $('#genW').value = comfyCfg.width;
      $('#genH').value = comfyCfg.height;
      saveComfyCfg();
    });
    on('#genWf', 'input', () => { comfyCfg.workflow = $('#genWf').value; saveComfyCfg(); });

    /* LoRA */
    on('#btnLoraRefresh', 'click', async () => {
      setGenStatus('读取 LoRA…', 'wait');
      if (!(await comfyPing(true))) return;
      const ok = await comfyLoras();
      setGenStatus(ok ? ('已连接 ' + comfyUrl()) : 'LoRA 列表读取失败', ok ? 'ok' : 'bad');
      if (ok) toast(comfyLoraList.length ? '读到 ' + comfyLoraList.length + ' 个 LoRA' : 'models/loras 是空的');
    });
    on('#btnLoraAdd', 'click', () => {
      const sel = $('#genLoraSel');
      const name = sel && sel.value;
      if (!name) { toast('先点「刷新」选一个 LoRA'); return; }
      let w = +$('#genLoraW').value;
      if (!isFinite(w)) w = 1;
      comfyCfg.loras = comfyCfg.loras || [];
      const ex = comfyCfg.loras.find(l => l.name === name);
      if (ex) ex.w = w; else comfyCfg.loras.push({ name: name, w: w });
      renderLoraList();
      saveComfyCfg();
      toast('已加入 ' + name + '（权重 ' + w + '）');
    });
    const loraBox = $('#genLoraList');
    if (loraBox) {
      loraBox.addEventListener('click', e => {
        const d = e.target.closest('[data-del]');
        if (!d) return;
        comfyCfg.loras.splice(+d.getAttribute('data-del'), 1);
        renderLoraList();
        saveComfyCfg();
      });
      loraBox.addEventListener('change', e => {
        const inp = e.target.closest('input[data-w]');
        if (!inp) return;
        const i = +inp.getAttribute('data-w');
        let w = +inp.value;
        if (!isFinite(w)) w = 1;
        w = Math.max(-3, Math.min(3, w));
        inp.value = w;
        comfyCfg.loras[i].w = w;
        saveComfyCfg();
      });
    }
    on('#genNeg', 'input', () => { comfyCfg.neg = $('#genNeg').value; saveComfyCfg(); });

    /* 翻译记忆 */
    on('#setAutoTr', 'change', () => {
      state.autoTr = $('#setAutoTr').checked;
      save();
      if (state.autoTr) {
        queueTr([].concat(state.sel, state.neg, state.custom).map(x => x.en));
        autoTrScan();
      }
    });
    on('#btnTrMgr', 'click', () => {
      openModal('modalTr');
      $('#trSearch').value = '';
      renderTrList();
      queueTr([].concat(state.sel, state.neg, state.custom).map(x => x.en));
    });
    on('#trSearch', 'input', renderTrList);
    on('#trOnlyMiss', 'change', renderTrList);
    on('#trAll', 'change', renderTrList);
    on('#btnTrAuto', 'click', autoTrAll);
    on('#btnTrClearAuto', 'click', () => {
      let n = 0;
      Array.from(TRMEM.keys()).forEach(k => {
        const v = TRMEM.get(k);
        if (v && !v.manual) { TRMEM.delete(k); n++; }
      });
      trSaveMem();
      renderTrList();
      trPingUi();
      toast(n ? '清掉 ' + n + ' 条自动翻译' : '没有自动翻译的记录');
    });
    on('#btnTrExport', 'click', () => {
      const o = {};
      TRMEM.forEach((v, k) => { o[k] = { zh: v.zh, manual: !!v.manual }; });
      const blob = new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'pg-translate-memory.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    on('#btnTrImport', 'click', () => $('#trFile').click());
    on('#trFile', 'change', () => {
      const f = $('#trFile').files && $('#trFile').files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const d = JSON.parse(String(fr.result || '{}'));
          let n = 0;
          Object.keys(d || {}).forEach(k => {
            const v = d[k];
            const zh = typeof v === 'string' ? v : (v && v.zh);
            if (!zh) return;
            TRMEM.set(k, { zh: String(zh), manual: !!(v && v.manual) });
            n++;
          });
          trSaveMem();
          renderTrList();
          trPingUi();
          toast('导入了 ' + n + ' 条');
        } catch (e) { toast('导入失败：JSON 不对'); }
      };
      fr.readAsText(f);
      $('#trFile').value = '';
    });

    const list = $('#trList');
    if (list) {
      list.addEventListener('click', e => {
        const b = e.target.closest('button[data-act="trsave"]');
        if (!b) return;
        const row = b.closest('.tr-row');
        const en = row.getAttribute('data-en');
        const v = row.querySelector('input').value.trim();
        trSet(en, v, true);
        trPingUi();
        toast(v ? '已保存' : '已清空');
      });
      list.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const inp = e.target.closest('input');
        if (!inp) return;
        e.preventDefault();
        const row = inp.closest('.tr-row');
        trSet(row.getAttribute('data-en'), inp.value.trim(), true);
        trPingUi();
        toast('已保存');
      });
    }

    /* 就地编辑浮层 */
    on('#trPopupSave', 'click', saveTrQuick);
    on('#trPopupCancel', 'click', closeTrQuick);
    on('#trPopupDel', 'click', () => {
      if (trQuickEn) { trSet(trQuickEn, '', true); toast('已清掉这条释义'); }
      closeTrQuick();
      trPingUi();
    });
    on('#trPopupIn', 'keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); saveTrQuick(); }
      if (e.key === 'Escape') closeTrQuick();
    });

    /* 中文对照开关关掉时也温和地停一下队列 */
    on('#chkZh', 'change', () => { if (state.showZh) autoTrScan(); });

    /* 点别处关掉就地编辑浮层 */
    document.addEventListener('mousedown', e => {
      const pop = document.getElementById('trPopup');
      if (!pop || pop.hidden) return;
      if (pop.contains(e.target)) return;
      if (e.target.closest && e.target.closest('[data-tr]')) return;
      closeTrQuick();
    }, true);
  }


  /* =====================================================================
     5.9 图片库：拖图存提示词、一键填回、生图自动存档（IndexedDB）
     5.95 主提示词框可编辑：回车 / 停止输入后自动同步成标签
     5.97 已选标签拖拽排序
     ===================================================================== */

  const GAL_DB = 'pg_gallery_v1';
  const GAL_STORE = 'items';
  const GAL_AUTO_MAX = 100;
  let galDbP = null;
  let galCache = [];
  let galCur = null;

  let galBackend = null;          // 'idb' | 'ls'（浏览器禁了 IndexedDB 时自动降级）
  const GAL_LS = 'pg_gallery_ls_v1';

  function galOpenDb() {
    if (galDbP) return galDbP;
    galDbP = new Promise((resolve, reject) => {
      let settled = false;
      const fail = (e) => { if (!settled) { settled = true; reject(e || new Error('indexedDB 不可用')); } };
      const to = setTimeout(() => fail(new Error('indexedDB 超时')), 1800);
      let req;
      try { req = indexedDB.open(GAL_DB, 1); } catch (e) { clearTimeout(to); fail(e); return; }
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(GAL_STORE)) {
            const st = db.createObjectStore(GAL_STORE, { keyPath: 'id' });
            st.createIndex('ts', 'ts');
            st.createIndex('kind', 'kind');
          }
        } catch (e) { /* ignore */ }
      };
      req.onsuccess = () => { if (settled) return; settled = true; clearTimeout(to); resolve(req.result); };
      req.onerror = () => { clearTimeout(to); fail(req.error); };
      req.onblocked = () => fail(new Error('indexedDB 被占用'));
    });
    return galDbP;
  }

  function galLsAll() {
    try { const a = JSON.parse(localStorage.getItem(GAL_LS) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }

  function galLsWrite(arr) {
    try { localStorage.setItem(GAL_LS, JSON.stringify(arr)); return true; }
    catch (e) { toast('浏览器存储满了，先删几张旧图'); return false; }
  }

  function blobToDataUrl(b) {
    return new Promise(res => {
      try {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ''));
        r.onerror = () => res('');
        r.readAsDataURL(b);
      } catch (e) { res(''); }
    });
  }

  async function galInitBackend() {
    if (galBackend) return galBackend;
    if (window.__GAL_FORCE_LS__) { galBackend = 'ls'; return galBackend; }
    try { await galOpenDb(); galBackend = 'idb'; }
    catch (e) { galBackend = 'ls'; galDbP = null; }
    return galBackend;
  }

  function galTx(mode) {
    return galOpenDb().then(db => db.transaction(GAL_STORE, mode).objectStore(GAL_STORE));
  }

  function galPut(item) {
    return galInitBackend().then(be => {
      if (be === 'ls') {
        return (async () => {
          const rec = Object.assign({}, item);
          if (rec.thumb instanceof Blob) rec.thumb = await blobToDataUrl(rec.thumb);
          const all = galLsAll();
          const i = all.findIndex(x => x.id === rec.id);
          if (i >= 0) all[i] = rec; else all.unshift(rec);
          galLsWrite(all.slice(0, 400));
          return rec;
        })();
      }
      return galTx('readwrite').then(st => new Promise((res, rej) => {
        const r = st.put(item);
        r.onsuccess = () => res(item);
        r.onerror = () => rej(r.error);
      }));
    });
  }

  function galAll() {
    return galInitBackend().then(be => {
      if (be === 'ls') {
        return Promise.resolve(galLsAll().sort((a, b) => (b.ts || 0) - (a.ts || 0)));
      }
      return galTx('readonly').then(st => new Promise((res, rej) => {
        const out = [];
        const r = st.openCursor();
        r.onsuccess = () => {
          const c = r.result;
          if (c) { out.push(c.value); c.continue(); }
          else res(out.sort((a, b) => (b.ts || 0) - (a.ts || 0)));
        };
        r.onerror = () => rej(r.error);
      }));
    });
  }

  function galDel(id) {
    return galInitBackend().then(be => {
      if (be === 'ls') {
        galLsWrite(galLsAll().filter(x => x.id !== id));
        return Promise.resolve(true);
      }
      return galTx('readwrite').then(st => new Promise((res, rej) => {
        const r = st.delete(id);
        r.onsuccess = () => res(true);
        r.onerror = () => rej(r.error);
      }));
    });
  }

  function galThumb(blob, max) {
    /* 降级到 localStorage 时缩小缩略图，100 张也能塞得下 */
    const cap = galBackend === 'ls' ? Math.min(max || 420, 240) : (max || 420);
    const qual = galBackend === 'ls' ? 0.7 : 0.82;
    return new Promise(resolve => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const m = Math.max(cap, 120);
          const k = Math.min(1, m / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * k));
          cv.height = Math.max(1, Math.round(img.height * k));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(b => { URL.revokeObjectURL(url); resolve(b || blob); }, 'image/jpeg', qual);
        } catch (e) { URL.revokeObjectURL(url); resolve(blob); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(blob); };
      img.src = url;
    });
  }

  function galId() { return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* 从图片里读出提示词 / 底模 / LoRA，组装成一条库记录 */
  async function galFromFile(file, kind) {
    const buf = await file.arrayBuffer();
    let text = '';
    let info = null;
    try { const m = readImageMeta(buf); if (m && tidyText(m.text)) text = m.text; } catch (e) { /* ignore */ }
    try { info = imageGenInfo(buf); } catch (e) { info = null; }
    let pos = text || '';
    let neg = '';
    const nm = /\nNegative prompt:\s*([\s\S]*)$/i.exec(pos);
    if (nm) { neg = nm[1].trim(); pos = pos.slice(0, nm.index).trim(); }
    const thumb = await galThumb(file, 420);
    return {
      id: galId(),
      ts: Date.now(),
      kind: kind || 'manual',
      fav: false,
      name: file.name || 'image',
      thumb: thumb,
      pos: pos.trim(),
      neg: neg.trim(),
      base: (info && info.base && info.base[0] && info.base[0].name) || '',
      loras: (info && info.loras ? info.loras : []).map(l => l.name).join(', '),
      vae: (info && info.vae) || '',
      settings: (info && info.settings ? info.settings.map(x => x.k + ' ' + x.v).join(' · ') : '')
    };
  }

  async function galAddFiles(files, kind) {
    const arr = Array.from(files || []).filter(f => /^image\//.test(f.type || '') || /\.(png|jpe?g|webp)$/i.test(f.name || ''));
    if (!arr.length) { toast('没有可用的图片'); return 0; }
    let n = 0;
    for (let i = 0; i < arr.length; i++) {
      try {
        const rec = await galFromFile(arr[i], kind);
        await galPut(rec);
        n++;
      } catch (e) { /* 单张失败不影响其它 */ }
    }
    await galLoad();
    toast('已存入图片库：' + n + ' 张');
    return n;
  }

  /* 生图完成后的自动存档：只留最近 100 张 */
  async function galAutoSave(urls, meta) {
    try {
      const list = Array.isArray(urls) ? urls : [];
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        let blob = null;
        try {
          const r = await comfyFetch(u, {}, 30000);
          if (r && r.ok) blob = await r.blob();
        } catch (e) { blob = null; }
        if (!blob) continue;
        const thumb = await galThumb(blob, 420);
        await galPut({
          id: galId(), ts: Date.now(), kind: 'auto', fav: false,
          name: (String(u).split('filename=')[1] || 'gen').split('&')[0],
          thumb: thumb,
          pos: (meta && meta.pos) || '',
          neg: (meta && meta.neg) || '',
          base: (meta && meta.model) || '',
          loras: (meta && meta.loras ? meta.loras.map(l => l.name || l).join(', ') : ''),
          vae: '', settings: ''
        });
      }
      /* 超出上限就删最老的（只删自动的） */
      const all = await galAll();
      const autos = all.filter(x => x.kind === 'auto');
      if (autos.length > GAL_AUTO_MAX) {
        const dead = autos.slice(GAL_AUTO_MAX);
        for (let i = 0; i < dead.length; i++) { try { await galDel(dead[i].id); } catch (e) { } }
      }
      if (state.modalOpen === 'gallery') galLoad();
    } catch (e) { /* 存档失败不影响生图 */ }
  }

  function galThumbUrl(blob) {
    if (!blob) return '';
    if (typeof blob === 'string') return blob;
    return URL.createObjectURL(blob);
  }

  async function galLoad() {
    try { await galInitBackend(); galCache = await galAll(); } catch (e) { galCache = []; }
    galRender();
  }

  function galFiltered() {
    const q = ($('#galSearch') && $('#galSearch').value || '').trim().toLowerCase();
    const f = ($('#galFilter') && $('#galFilter').value) || 'all';
    return galCache.filter(it => {
      if (f === 'fav' && !it.fav) return false;
      if (f === 'auto' && it.kind !== 'auto') return false;
      if (!q) return true;
      return ((it.pos || '') + ' ' + (it.neg || '') + ' ' + (it.base || '') + ' ' + (it.loras || '')).toLowerCase().indexOf(q) >= 0;
    });
  }

  function galRender() {
    const box = $('#galGrid');
    if (!box) return;
    const list = galFiltered();
    $('#galCount').textContent = list.length + ' / ' + galCache.length + ' 张';
    if (!list.length) {
      box.innerHTML = '<div class="muted small" style="grid-column:1/-1;padding:14px;text-align:center">还没有图片。拖一张进来，或者先去生图——生图结果会自动进这里。</div>';
      return;
    }
    box.innerHTML = list.map(it => {
      const src = galThumbUrl(it.thumb);
      const line = (it.pos || '').slice(0, 60) || '(没有提示词)';
      return '<div class="gal-card' + (galCur && galCur.id === it.id ? ' sel' : '') + '" data-gid="' + esc(it.id) + '">' +
        (src ? '<img src="' + esc(src) + '" alt="" loading="lazy">' : '') +
        (it.kind === 'auto' ? '<span class="badge-auto">自动</span>' : '') +
        (it.fav ? '<span class="badge-fav">★</span>' : '') +
        '<span class="tagline">' + esc(line) + '</span></div>';
    }).join('');
  }

  function galShow(id) {
    const it = galCache.find(x => x.id === id);
    if (!it) return;
    galCur = it;
    $('#galDetail').hidden = false;
    $('#galTitle').textContent = it.name || '图片';
    $('#galPos').value = it.pos || '';
    $('#galNeg').value = it.neg || '';
    const bits = [];
    if (it.base) bits.push('底模 ' + it.base);
    if (it.loras) bits.push('LoRA ' + it.loras);
    if (it.settings) bits.push(it.settings);
    $('#galMeta').textContent = new Date(it.ts || Date.now()).toLocaleString();
    $('#galInfo').textContent = bits.join(' · ') || '这张图没有带生成参数';
    $('#galFavBtn').textContent = it.fav ? '★ 取消收藏' : '★ 收藏';
    galRender();
  }

  function galFillMain(withNeg) {
    if (!galCur) { toast('先点一张图'); return; }
    const n = setListFromText(galCur.pos || '', 'pos');
    let m = 0;
    if (withNeg) m = setListFromText(galCur.neg || '', 'neg');
    closeModal('modalGallery');
    renderSelected();
    renderGrid();
    save();
    toast('已填入 ' + n + ' 个正向标签' + (withNeg ? '、' + m + ' 个负面' : ''));
  }

  async function galSaveEdit() {
    if (!galCur) return;
    galCur.pos = $('#galPos').value;
    galCur.neg = $('#galNeg').value;
    galCur.ts = galCur.ts || Date.now();
    await galPut(galCur);
    await galLoad();
    toast('已保存');
  }

  async function galToggleFav() {
    if (!galCur) return;
    galCur.fav = !galCur.fav;
    await galPut(galCur);
    await galLoad();
    galShow(galCur.id);
  }

  async function galDeleteCur() {
    if (!galCur) return;
    if (!confirm('从图片库删除这张？')) return;
    const id = galCur.id;
    await galDel(id);
    galCur = null;
    $('#galDetail').hidden = true;
    await galLoad();
    toast('已删除');
  }

  function openGallery() {
    openModal('modalGallery');
    state.modalOpen = 'gallery';
    galLoad();
  }

  function initGallery() {
    if (!$('#modalGallery')) return;
    const openers = ['#btnGallery'];
    openers.forEach(sel => { const b = $(sel); if (b) b.addEventListener('click', openGallery); });
    const drop = $('#galDrop');
    const fileIn = $('#galFile');
    if (drop && fileIn) {
      drop.addEventListener('click', () => fileIn.click());
      fileIn.addEventListener('change', async () => { await galAddFiles(fileIn.files, 'manual'); fileIn.value = ''; });
      ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove('over')));
      drop.addEventListener('drop', async e => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer && e.dataTransfer.files) await galAddFiles(e.dataTransfer.files, 'manual');
      });
    }
    /* 整页也能接拖拽进来的图片（在弹窗里时） */
    const modal = $('#modalGallery');
    if (modal) {
      modal.addEventListener('dragover', e => e.preventDefault());
      modal.addEventListener('drop', async e => {
        if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
        e.preventDefault();
        await galAddFiles(e.dataTransfer.files, 'manual');
      });
    }
    const grid = $('#galGrid');
    if (grid) grid.addEventListener('click', e => {
      const card = e.target.closest('[data-gid]');
      if (card) galShow(card.getAttribute('data-gid'));
    });
    if ($('#galSearch')) $('#galSearch').addEventListener('input', () => galRender());
    if ($('#galFilter')) $('#galFilter').addEventListener('change', () => galRender());
    if ($('#galFill')) $('#galFill').addEventListener('click', () => galFillMain(true));
    if ($('#galFillNeg')) $('#galFillNeg').addEventListener('click', () => {
      if (!galCur) return;
      const m = setListFromText(galCur.neg || '', 'neg');
      renderSelected(); renderGrid(); save();
      toast('已填入 ' + m + ' 个负面标签');
    });
    if ($('#galSaveBtn')) $('#galSaveBtn').addEventListener('click', galSaveEdit);
    if ($('#galFavBtn')) $('#galFavBtn').addEventListener('click', galToggleFav);
    if ($('#galDelBtn')) $('#galDelBtn').addEventListener('click', galDeleteCur);
  }

  /* ---------- 主提示词框：可编辑 + 回车/停笔自动同步 ---------- */

  let outTimer = null;
  let outDirty = false;

  function textToItems(text) {
    const raw = String(text || '').replace(/\r/g, '').replace(/\n+/g, ',').split(',');
    const out = [];
    const seen = {};
    raw.forEach(tk => {
      let s = String(tk || '').trim();
      if (!s) return;
      let w = 1;
      const wm = /:([0-9]*\.?[0-9]+)\)\s*$/.exec(s);
      if (wm) {
        w = Number(wm[1]) || 1;
        s = s.slice(0, s.length - wm[0].length);
      }
      s = s.replace(/^[([{]+/, '').replace(/[)\]}]+\s*$/, '').replace(/\\/g, '').trim();
      if (!s) return;
      const k = norm(s);
      if (!k || seen[k]) return;
      seen[k] = 1;
      out.push({ key: k, en: s, zh: zhLookup(s), w: clamp(Number(w || 1), 0.1, 2) });
    });
    return out;
  }

  /* 库里没有的新词，自动收进「自定义」；返回是否真的新收录 */
  let lastFresh = 0;

  function collectNewTag(en, zh) {
    en = String(en || '').trim();
    const k = norm(en);
    if (!k || k.length > 80) return false;
    if (INDEX.has(k)) return false;
    if (state.custom.some(t => norm(t.en) === k)) return false;
    const z = zh || zhLookup(en) || trGet(en) || '';
    state.custom.push({ en: en, zh: z });
    idxAdd(en, z);
    if (!z) queueTr(en);
    return true;
  }

  function setListFromText(text, mode, collect) {
    const items = visiblePrompts(textToItems(text));
    const list = mode === 'neg' ? state.neg : state.sel;
    const prior = new Map(list.map(t => [t.key, t]));
    const hidden = list.filter(t => !promptVisible(t));
    list.length = 0;
    list.push(...hidden);
    lastFresh = 0;
    items.forEach(it => {
      if (!it.zh) it.zh = zhLookup(it.en) || trGet(it.en) || '';
      const old = prior.get(it.key);
      if (old?.groupOwners) { it.groupOwners = old.groupOwners.slice(); it.groupOnly = old.groupOnly; }
      list.push(it);
      if (!it.zh) queueTr(it.en);
      if (collect && collectNewTag(it.en, it.zh)) lastFresh++;
    });
    return items.length;
  }

  function commitOutput() {
    clearTimeout(outTimer);
    outTimer = null;
    if (!outDirty) return;
    outDirty = false;
    const n = setListFromText(el.output.value, state.mode, true);
    renderSelected();
    renderGrid();
    renderNav();
    save();
    toast('已按你改的文本更新为 ' + n + ' 个标签' +
      (lastFresh ? '，新收录 ' + lastFresh + ' 个词进自定义' : ''));
  }

  function initOutputEdit() {
    const box = el.output;
    if (!box) return;
    box.addEventListener('input', () => {
      outDirty = true;
      clearTimeout(outTimer);
      outTimer = setTimeout(commitOutput, 900);
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        outDirty = true;
        commitOutput();
      }
    });
    box.addEventListener('blur', () => { if (outDirty) commitOutput(); });
  }

  /* ---------- 已选标签：拖拽排序 ---------- */

  function initDragSort() {
    const box = el.selList;
    if (!box) return;
    let dragKey = '';
    box.addEventListener('dragstart', e => {
      const row = e.target.closest('.sel-item');
      if (!row) { e.preventDefault(); return; }
      dragKey = row.getAttribute('data-key');
      row.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragKey); } catch (err) { }
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    box.addEventListener('dragover', e => {
      if (!dragKey) return;
      e.preventDefault();
      const row = e.target.closest('.sel-item');
      Array.prototype.forEach.call(box.querySelectorAll('.drop-target'), x => x.classList.remove('drop-target'));
      if (row && row.getAttribute('data-key') !== dragKey) row.classList.add('drop-target');
    });
    box.addEventListener('dragleave', e => {
      const row = e.target.closest('.sel-item');
      if (row) row.classList.remove('drop-target');
    });
    box.addEventListener('drop', e => {
      if (!dragKey) return;
      e.preventDefault();
      const row = e.target.closest('.sel-item');
      const targetKey = row && row.getAttribute('data-key');
      if (state.autoOrder) {
        const list = currentList();
        const ordered = viewList(list);
        const prior = new Map(list.map(t => [t.key, t]));
    const hidden = list.filter(t => !promptVisible(t));
        list.splice(0, list.length, ...ordered, ...hidden);
        state.autoOrder = false;
        const cb = $('#chkOrder');
        if (cb) cb.checked = false;
        toast('已切到手动排序，随便拖');
      }
      const list = currentList();
      const from = list.findIndex(x => x.key === dragKey);
      let to = targetKey ? list.findIndex(x => x.key === targetKey) : list.length - 1;
      if (from < 0 || to < 0 || from === to) { dragKey = ''; return; }
      const moved = list.splice(from, 1)[0];
      if (from < to) to -= 1;
      list.splice(to, 0, moved);
      dragKey = '';
      renderSelected();
      renderGrid();
      save();
    });
    box.addEventListener('dragend', () => {
      dragKey = '';
      Array.prototype.forEach.call(box.querySelectorAll('.dragging,.drop-target'), x => {
        x.classList.remove('dragging');
        x.classList.remove('drop-target');
      });
    });
  }

  initGallery();
  initOutputEdit();
  initDragSort();


  /* =====================================================================
     5.99 已选标签：鼠标悬停看全文、点词改名、点权重改数值
     ===================================================================== */

  let selTipEl = null;
  let selTipTimer = null;

  function initSelTip() {
    if (selTipEl) return;
    selTipEl = document.createElement('div');
    selTipEl.className = 'sel-tip';
    document.body.appendChild(selTipEl);
    let last = null;
    document.addEventListener('mouseover', e => {
      const t = e.target.closest && e.target.closest('#selectedList .sel-txt[data-en]');
      if (!t || t === last) return;
      last = t;
      clearTimeout(selTipTimer);
      selTipTimer = setTimeout(() => {
        const en = t.getAttribute('data-en') || '';
        const zh = t.getAttribute('data-zh') || '';
        selTipEl.innerHTML = '<div class="tip-en">' + esc(en) + '</div>' +
          (zh ? '<div class="tip-zh">' + esc(zh) + '</div>' : '<div class="tip-zh" style="color:var(--muted)">（还没译文，点词按回车会自动翻译）</div>') +
          '<div class="tip-hint">点一下改英文 · 点 ×N 改权重 · 拖 ⠿ 换顺序</div>';
        const r = t.getBoundingClientRect();
        selTipEl.classList.add('on');
        const tw = selTipEl.offsetWidth, th = selTipEl.offsetHeight;
        let x = Math.min(r.left, window.innerWidth - tw - 12);
        let y = r.bottom + 8;
        if (y + th > window.innerHeight - 8) y = Math.max(8, r.top - th - 8);
        selTipEl.style.left = Math.max(8, x) + 'px';
        selTipEl.style.top = y + 'px';
      }, 220);
    });
    document.addEventListener('mouseout', e => {
      const t = e.target.closest && e.target.closest('#selectedList .sel-txt[data-en]');
      if (!t) return;
      last = null;
      clearTimeout(selTipTimer);
      selTipEl.classList.remove('on');
    });
    window.addEventListener('scroll', () => { if (selTipEl) selTipEl.classList.remove('on'); }, true);
  }

  function selItemByKey(key) {
    const list = currentList();
    return { it: list.find(x => x.key === key), list: list };
  }

  function startSelRename(row) {
    if (!row || row.querySelector('.sel-edit')) return;
    const hi = row.dataset.key;
    const got = selItemByKey(hi);
    if (!got.it) return;
    const it = got.it, list = got.list;
    const txt = row.querySelector('.sel-txt');
    if (!txt) return;
    const input = document.createElement('input');
    input.className = 'sel-edit';
    input.value = it.en;
    input.setAttribute('spellcheck', 'false');
    txt.style.display = 'none';
    row.insertBefore(input, txt);
    input.focus();
    input.select();
    let closed = false;
    const finish = (ok) => {
      if (closed) return;
      closed = true;
      const val = String(input.value || '').trim();
      if (input.parentNode) input.parentNode.removeChild(input);
      txt.style.display = '';
      if (!ok || !val || val === it.en) { renderSelected(); return; }
      const k = norm(val);
      if (k !== it.key) {
        const dup = list.find(x => x !== it && x.key === k);
        if (dup) {
          const idx = list.indexOf(it);
          if (idx >= 0) list.splice(idx, 1);
          renderSelected(); renderGrid(); save();
          toast('已经有这个词了，重复的已合并');
          return;
        }
        it.en = val;
        it.key = k;
        it.zh = zhLookup(val) || '';
        if (!it.zh) queueTr(val);
        /* 同步自定义词条，避免下次又从词库取回旧写法 */
        state.custom.forEach(c => { if (norm(c.en) === k) c.zh = c.zh || it.zh; });
      }
      renderSelected(); renderGrid(); save();
      toast('已改成 ' + it.en + (it.zh ? '（' + it.zh + '）' : ''));
    };
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('mousedown', e => e.stopPropagation());
    input.addEventListener('click', e => e.stopPropagation());
  }

  function startWeightEdit(row) {
    if (!row || row.querySelector('.sel-edit.wedit')) return;
    const got = selItemByKey(row.dataset.key);
    if (!got.it) return;
    const it = got.it;
    const wEl = row.querySelector('.w[data-wedit]');
    if (!wEl) return;
    const input = document.createElement('input');
    input.className = 'sel-edit wedit';
    input.type = 'number';
    input.step = '0.05';
    input.min = '0.1';
    input.max = '2';
    input.value = String(it.w || 1);
    wEl.style.display = 'none';
    wEl.parentNode.insertBefore(input, wEl.nextSibling);
    input.focus();
    input.select();
    let closed = false;
    const finish = (ok) => {
      if (closed) return;
      closed = true;
      const v = Number(input.value);
      if (input.parentNode) input.parentNode.removeChild(input);
      wEl.style.display = '';
      if (ok && isFinite(v) && v > 0) {
        it.w = clamp(Number(v.toFixed(2)), 0.1, 2);
        renderSelected(); renderGrid(); save();
        toast(it.en + ' 权重 ' + fmtW(it.w));
      } else {
        renderSelected();
      }
    };
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('mousedown', e => e.stopPropagation());
    input.addEventListener('click', e => e.stopPropagation());
  }

  initSelTip();

  /* =====================================================================
     9. 启动
     ===================================================================== */

  function init() {
    load();
    lastAdultPermission = undefined;
    syncAdultPermission();

    syncCharTags();
    el.search.value = '';
    $('#chkZh').checked = state.showZh;
    $('#chkEscape').checked = state.escape;
    $('#chkEscape').disabled = state.syntax !== 'sd';
    $('#chkOrder').checked = state.autoOrder;
    $('#chkOnline').checked = state.online;
    $('#transOnline').checked = state.online;
    $('#transForce').checked = state.forceOnline;
    if ($('#setAutoTr')) $('#setAutoTr').checked = !!state.autoTr;
    loadAiCfg();
    $('#syntax').value = state.syntax;
    $('#libStat').textContent =
      `${TOTAL_TAGS} 个标签 · ${CATS.length} 个分类 · ${CHARS.length} 个游戏角色 · ${PRESETS.length} 个预设`;
    state.randomSet = [];
    bind();
    $('#embeddedJumpComposer')?.addEventListener('click', e => { e.preventDefault(); composer.scrollIntoView({block:'start'}); });
    $$('.page-composer-jump').forEach(b => b.addEventListener('click', () => composer.scrollIntoView({block:'start'})));
    bindExtra();
    syncModeSeg();
    renderAll();
    loadComfyCfg();
    bindComfyStatusClick();
    // Connect to ComfyUI only when the user explicitly opens or checks generation.
    queueTr([].concat(state.sel, state.neg, state.custom).map(x => x.en));
    setTimeout(queueTrAllMissing, 2500);
    window.PromptGenerator = {navigate:navigateGenerator, search:searchGenerator};
    if (embedded) { try { parent.SITE_SHELL?.syncGeneratorFrame(); } catch {} }
  }

  /* ===== 界面主题 ===== */
  const THEME_KEY = 'pg_theme';
  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  function applyTheme(t) {
    const v = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', v);
    try { localStorage.setItem(THEME_KEY, v); } catch (e) { /* ignore */ }
    const sel = $('#setTheme');
    if (sel) sel.value = v;
  }
  applyTheme(currentTheme());
  const selTheme = $('#setTheme');
  if (selTheme) {
    if (parent !== window) {
      try {
        const host = parent.document.documentElement;
        const syncTheme = () => applyTheme(host.dataset.theme);
        syncTheme();
        new MutationObserver(syncTheme).observe(host, {attributes:true, attributeFilter:['data-theme']});
        selTheme.closest('.set-row').hidden = true;
      } catch { selTheme.addEventListener('change', e => applyTheme(e.target.value)); }
    } else selTheme.addEventListener('change', e => applyTheme(e.target.value));
  }
  let lastAdultPermission;
  function syncAdultPermission() {
    const allowed = siteAdultAllowed();
    if (lastAdultPermission === allowed) return;
    lastAdultPermission = allowed;
    if (!allowed && isNsfwCat(state.cat)) state.cat = 'style';
    if (el.grid && el.grid.children.length) {
      renderAll();
      if (embedded && routedPage === 'characters') renderCharModal();
      if (aiLast) renderAiResult(aiLast);
      const draft = $('#addResult');
      if (draft?.value) renderPreview(resultItems(), $('#addPreview'));
    }
  }
  syncAdultPermission();
  try {
    if (parent !== window) new MutationObserver(syncAdultPermission).observe(parent.document.body, {
      attributes:true, attributeFilter:['class']
    });
  } catch {}
  window.addEventListener('storage', e => { if (e.key === 'adult') syncAdultPermission(); });

  /* ===== 分离加载的三个下拉：一改就存 ===== */
  [['#genClip', 'clip'], ['#genClipType', 'clipType'], ['#genVae', 'vae'], ['#genWeightDtype', 'weightDtype']].forEach(pair => {
    const n = $(pair[0]);
    if (!n) return;
    n.addEventListener('change', () => { comfyCfg[pair[1]] = n.value; saveComfyCfg(); });
    if (comfyCfg[pair[1]]) n.value = comfyCfg[pair[1]];
  });
  const selCk = $('#genCkpt');
  if (selCk) selCk.addEventListener('change', () => {
    if (comfyCfg.mode === 'unet') comfyCfg.unet = selCk.value;
    else comfyCfg.ckpt = selCk.value;
    saveComfyCfg();
  });
  applyUnetBox();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();




})();
