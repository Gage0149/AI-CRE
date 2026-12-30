'use strict';
/* AI-CRE Premium interactions: cmdk-style command palette (Ctrl/Cmd+K),
   Motion-style reveal, view transitions. Native implementation, no dependencies.
   Homepage hero is intentionally untouched. */
(() => {
  const $ = selector => document.querySelector(selector);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Command palette ---------- */
  const ACTIONS = [
    {group:'页面', title:'首页', sub:'整屏大图', kind:'页面', hash:'#home'},
    {group:'页面', title:'参考图库', sub:'姿势 / 服装 / 人像参考图', kind:'页面', hash:'#pose'},
    {group:'页面', title:'画廊', sub:'收藏图片与提示词', kind:'页面', hash:'#gallery'},
    {group:'页面', title:'作品', sub:'个人 AI 作品', kind:'页面', hash:'#portfolio'},
    {group:'页面', title:'TAG 组合工具', sub:'拼装自己的提示词', kind:'页面', hash:'#tags'},
    {group:'参考图库分类', title:'姿势库', sub:'288 个姿势参考', kind:'分类', hash:'#pose'},
    {group:'参考图库分类', title:'深度姿势', sub:'深度图姿势参考', kind:'分类', hash:'#depth'},
    {group:'参考图库分类', title:'服装库', sub:'1,407 套服装', kind:'分类', hash:'#costume'},
    {group:'参考图库分类', title:'动画服装', sub:'1,760 套', kind:'分类', hash:'#anime'},
    {group:'参考图库分类', title:'人像库', sub:'1,499 张人像', kind:'分类', hash:'#portrait'},
    {group:'参考图库分类', title:'表情 / 发型', sub:'人物造型素材', kind:'分类', hash:'#expr'},
    {group:'参考图库分类', title:'场景 / 光影 / 道具', sub:'环境与物件素材', kind:'分类', hash:'#scene'},
    {group:'参考图库分类', title:'历代服饰', sub:'57 套历代服饰', kind:'分类', hash:'#dyn'},
    {group:'操作', title:'我的收藏', sub:'收藏的素材', kind:'操作', hash:'#fav'},
    {group:'操作', title:'切换深色 / 浅色模式', sub:'外观主题', kind:'操作', run:() => window.PoseWearTheme?.toggle()},
    {group:'操作', title:'管理后台', sub:'录入与发布内容', kind:'操作', run:() => { location.href = './manage.html'; }}
  ];
  let backdrop = null, input = null, list = null, items = [], activeIndex = 0, contentItems = null, lastFocus = null;

  function buildPalette() {
    backdrop = document.createElement('div');
    backdrop.className = 'premium-palette-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="premium-palette" role="dialog" aria-modal="true" aria-label="命令面板">
        <div class="premium-palette-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="text" placeholder="搜索作品、画廊、分类或操作…" autocomplete="off" aria-label="命令面板搜索">
          <kbd>Esc</kbd>
        </div>
        <div class="premium-palette-list" role="listbox"></div>
        <div class="premium-palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>Enter</kbd>打开</span><span><kbd>Esc</kbd>关闭</span></div>
      </div>`;
    document.body.append(backdrop);
    input = backdrop.querySelector('input');
    list = backdrop.querySelector('.premium-palette-list');
    backdrop.addEventListener('pointerdown', event => { if (event.target === backdrop) closePalette(); });
    input.addEventListener('input', () => renderPalette(input.value));
    input.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!items.length) return;
        activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        paintActive();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (items[activeIndex]) choose(items[activeIndex]);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
      }
    });
  }

  async function loadContentItems() {
    if (contentItems) return contentItems;
    const adultAllowed = document.body.classList.contains('adult');
    const draft = item => item?.draft === true || ['待审核', '草稿'].includes(String(item?.subcategory || '').trim());
    const fetchItems = path => fetch(path).then(r => r.ok ? r.json() : []).catch(() => []);
    const [works, gallery] = await Promise.all([fetchItems('content/portfolio.json'), fetchItems('content/gallery.json')]);
    const map = (rows, view, kind) => (Array.isArray(rows) ? rows : [])
      .filter(item => item && !draft(item) && (adultAllowed || item.adult !== true))
      .map(item => ({
        group: kind, title: item.title || '未命名', kind,
        sub: [item.subcategory, ...(Array.isArray(item.tags) ? item.tags.slice(0, 3) : [])].filter(Boolean).join(' · '),
        image: item.image || item.thumbnail || '', view, id: String(item.id || '')
      }));
    contentItems = [...map(works, 'portfolio', '作品'), ...map(gallery, 'gallery', '画廊')];
    return contentItems;
  }

  function score(item, query) {
    const title = item.title.toLowerCase(), sub = (item.sub || '').toLowerCase();
    if (title === query) return 100;
    if (title.startsWith(query)) return 80;
    if (title.includes(query)) return 60;
    if (sub.includes(query)) return 30;
    return 0;
  }

  async function renderPalette(rawQuery) {
    const query = String(rawQuery || '').trim().toLowerCase();
    const content = await loadContentItems();
    if (backdrop.hidden) return;
    let pool = [...ACTIONS, ...content];
    if (query) {
      pool = pool.map(item => ({item, s: score(item, query)})).filter(row => row.s > 0)
        .sort((a, b) => b.s - a.s).map(row => row.item);
    } else {
      pool = [...ACTIONS, ...content.slice(0, 6)];
    }
    items = pool.slice(0, 40);
    activeIndex = 0;
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'premium-palette-empty';
      empty.textContent = '没有找到匹配的内容，换个关键词试试';
      list.append(empty);
      return;
    }
    let lastGroup = '';
    items.forEach((item, index) => {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        const head = document.createElement('div');
        head.className = 'premium-palette-group';
        head.textContent = lastGroup;
        list.append(head);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'premium-palette-item';
      button.setAttribute('role', 'option');
      if (item.image) {
        const img = document.createElement('img');
        img.src = item.image;
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        button.append(img);
      }
      const text = document.createElement('span');
      text.className = 'pp-text';
      const title = document.createElement('span');
      title.className = 'pp-title';
      title.textContent = item.title;
      const sub = document.createElement('span');
      sub.className = 'pp-sub';
      sub.textContent = item.sub || '';
      text.append(title, sub);
      const kind = document.createElement('span');
      kind.className = 'pp-kind';
      kind.textContent = item.kind;
      button.append(text, kind);
      button.addEventListener('pointerenter', () => { activeIndex = index; paintActive(); });
      button.addEventListener('click', () => choose(item));
      list.append(button);
    });
    paintActive();
  }

  function paintActive() {
    list.querySelectorAll('.premium-palette-item').forEach((node, index) => {
      node.classList.toggle('active', index === activeIndex);
      if (index === activeIndex) node.scrollIntoView({block: 'nearest'});
    });
  }

  function choose(item) {
    closePalette();
    if (item.run) { item.run(); return; }
    if (item.view) {
      const search = $('#q');
      if (search) { search.value = ''; const clear = $('#qx'); if (clear) clear.hidden = true; }
      location.hash = '#' + item.view;
      let tries = 0;
      const open = () => {
        const cards = document.querySelectorAll('#' + item.view + 'Masonry .masonry-card');
        const target = [...cards].find(card => (card.getAttribute('aria-label') || '').includes(item.title));
        if (target) { target.click(); return; }
        if (++tries < 15) setTimeout(open, 220);
      };
      setTimeout(open, 260);
      return;
    }
    if (item.hash) location.hash = item.hash;
  }

  function openPalette() {
    if (!backdrop) buildPalette();
    lastFocus = document.activeElement;
    backdrop.hidden = false;
    input.value = '';
    renderPalette('');
    requestAnimationFrame(() => input.focus());
  }
  function closePalette() {
    if (backdrop) backdrop.hidden = true;
    if (lastFocus?.focus) lastFocus.focus();
  }
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      backdrop && !backdrop.hidden ? closePalette() : openPalette();
    }
  });
  // Search-box shortcut hint (desktop only via CSS).
  const searchBox = $('.top .search');
  if (searchBox && !searchBox.querySelector('.premium-kbd-hint')) {
    const hint = document.createElement('span');
    hint.className = 'premium-kbd-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<kbd>Ctrl</kbd><kbd>K</kbd>';
    searchBox.append(hint);
  }

  /* studioGuard: 创作台已移除，旧链接自动回到参考图库 */
  const studioGuard = () => { if (['#studio', '#history'].includes(location.hash)) location.hash = '#pose'; };
  addEventListener('hashchange', studioGuard); studioGuard();

  /* pwimgFallback: 参考图第三方图床加载失败/超时时自动切备用源 */
  const fallbackSrc = src => {
    try {
      const url = new URL(src);
      if (url.hostname !== 'pwimg.0vo.pro') return '';
      url.hostname = 'posewear.pages.dev';
      url.pathname = url.pathname.replace(/\/t\//, '/i/');
      return url.href;
    } catch { return ''; }
  };
  const swapToFallback = img => {
    if (!img || img.dataset.fallbackTried) return;
    const next = fallbackSrc(img.currentSrc || img.src);
    if (!next) return;
    img.dataset.fallbackTried = '1';
    img.referrerPolicy = 'no-referrer';
    const card = img.closest('.ph');
    if (card) card.classList.remove('err', 'done');
    img.src = next;
  };
  document.addEventListener('error', event => {
    if (event.target?.tagName === 'IMG') swapToFallback(event.target);
  }, true);
  const watchImages = root => root.querySelectorAll?.('img[src*="pwimg.0vo.pro"]:not([data-fallback-watched])').forEach(img => {
    img.dataset.fallbackWatched = '1';
    img.referrerPolicy = 'no-referrer';
    setTimeout(() => { if (!img.complete || !img.naturalWidth) swapToFallback(img); }, 6000);
  });
  watchImages(document);
  new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1) watchImages(n.parentElement || document); })))
    .observe(document.body, {childList: true, subtree: true});

  /* ---------- Reveal on scroll + view transition ---------- */
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('premium-in');
          observer.unobserve(entry.target);
        }
      });
    }, {rootMargin: '60px 0px'});
    const watch = root => root.querySelectorAll?.('.masonry-card:not(.premium-reveal)').forEach(card => {
      card.classList.add('premium-reveal');
      observer.observe(card);
    });
    watch(document);
    new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1) watch(node.parentElement || document);
    }))).observe(document.body, {childList: true, subtree: true});
  }
  if (!reducedMotion) {
    addEventListener('hashchange', () => {
      document.body.classList.remove('premium-view-enter');
      requestAnimationFrame(() => document.body.classList.add('premium-view-enter'));
      setTimeout(() => document.body.classList.remove('premium-view-enter'), 560);
    });
  }
})();
