'use strict';
/* 自定义主页、提示词、画廊、作品、视频五大页面；相对路径适配 GitHub Pages。 */
(() => {
  const $ = selector => document.querySelector(selector);
  const base = new URL('.', document.currentScript?.src || location.href);
  const siteFile = path => new URL(String(path).replace(/^\/+/, ''), base).href;
  const datasets = {
    gallery: {path:'content/gallery.json', items:null, pending:null, error:null, filter:'全部', visible:[], shown:0},
    portfolio: {path:'content/portfolio.json', items:null, pending:null, error:null, filter:'全部', visible:[], shown:0},
    video: {path:'content/videos.json', items:null, pending:null, error:null, filter:'全部', visible:[], shown:0}
  };
  // 画廊、作品、视频的二级菜单统一来自独立文件；素材 subcategory / tags 不会自动创建菜单。
  // 分类 R18 与单条素材 R18 完全独立，素材未配置成人标记时默认公开。
  const collectionFilters = {gallery:[],portfolio:[],video:[]};
  const PAGE_SIZE = 36; // 画廊/作品每批渲染数量，避免一次加载全部原图
  let collectionFiltersPending, collectionFiltersLoadedAt=0;
  function loadCollectionFilters() {
    if (!collectionFiltersPending && Date.now()-collectionFiltersLoadedAt>10000) collectionFiltersPending = fetch(siteFile('config/collection-menus.json'), {cache:'no-store'})
      .then(response => {if (!response.ok) throw Error('HTTP '+response.status);return response.json();})
      .then(config => {
        if (!config || typeof config!=='object' || Array.isArray(config)) throw Error('二级菜单配置格式错误');
        for (const view of ['gallery','portfolio','video']) {
          const rows = config?.[view];
          collectionFilters[view] = Array.isArray(rows) ? rows.filter(row => row && typeof row.name === 'string' && row.name.trim()) : [];
        }
        collectionFiltersLoadedAt=Date.now();
      }).catch(error => console.warn('画廊/作品/视频二级菜单配置读取失败，使用现有菜单', error)).finally(()=>{collectionFiltersPending=null;});
    return collectionFiltersPending || Promise.resolve();
  }
  // 画廊、作品共用顶部 R18 状态；未标记的素材默认公开。
  const isAdultItem = item => !!item && (item.adult === true || item.r18 === true || item.nsfw === true);
  // 内部工作状态不进前台：分类为「待审核/草稿」或带 draft 标记的内容，任何开关下都不显示。
  const DRAFT_CATEGORIES = new Set(['待审核', '草稿', 'draft']);
  const isDraftItem = item => !!item && (item.draft === true || DRAFT_CATEGORIES.has(String(item.subcategory || item.category || '').trim().toLowerCase()));
  // 图片缩略图：图床 img.wyfing.top 开启 Cloudflare Images Transformations 后，
  // 卡片自动改用 WebP 缩略图（作品原图 1.7–6.5MB，缩略图约几十 KB）；
  // 未开启时探测失败，自动回退原图，不产生逐图 404。开启方法见 README。
  let imageTransformReady = false;
  const imageTransformProbe = new Promise(resolve => {
    const probe = new Image();
    const timer = setTimeout(() => resolve(false), 2500);
    probe.onload = () => { clearTimeout(timer); imageTransformReady = true; resolve(true); };
    probe.onerror = () => { clearTimeout(timer); resolve(false); };
    probe.src = 'https://img.wyfing.top/cdn-cgi/image/width=80,quality=60,format=webp/r2_1796812926586_93q8na.jpg';
  });
  function thumbURL(url, width, quality = 75) {
    if (!imageTransformReady || !url) return url;
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== 'img.wyfing.top' || parsed.pathname.startsWith('/cdn-cgi/')) return url;
      return parsed.origin + '/cdn-cgi/image/width=' + width + ',quality=' + quality + ',format=webp' + parsed.pathname;
    } catch { return url; }
  }
  // 缩略图加载失败时回退原图（单张异常不影响整页）。
  function setImageSource(image, url, width, quality) {
    const thumb = thumbURL(url, width, quality);
    if (thumb !== url) {
      const previous = image.onerror;
      image.onerror = () => { image.onerror = previous; image.src = url; };
    }
    image.src = thumb;
  }
  const itemCategory = item => String(item?.subcategory || item?.category || '未分类').trim() || '未分类';
  const normalizedPrompt = item => String(item?.prompt_zh || '').trim().replace(/\s+/g,' ').toLowerCase() || String(item?.prompt_en || '').trim().replace(/\s+/g,' ').toLowerCase();
  function imageCollectionKey(item, fallbackIndex) {
    if (item?.collection_mode === 'independent') return 'item:' + fallbackIndex;
    const manualId = String(item?.collection_id || '').trim();
    if (manualId) return 'id:' + manualId.toLocaleLowerCase();
    const prompt = normalizedPrompt(item);
    return prompt ? 'prompt:' + prompt : 'item:' + fallbackIndex;
  }
  function groupImageCollections(items) {
    const groups = new Map();
    items.forEach((item, index) => {
      const key = imageCollectionKey(item, index);
      if (!groups.has(key)) groups.set(key, {key, items:[]});
      const members=groups.get(key).items;
      const main=String(item.image||item.thumbnail||'').trim();
      const extra=Array.isArray(item.additional_images)?item.additional_images:[];
      const rawIndex=Number.isInteger(item.collection_cover_index)?item.collection_cover_index:0;
      const selected=rawIndex===0?main:typeof extra[rawIndex-1]==='string'?extra[rawIndex-1].trim():'';
      const seen=new Set();
      const candidates=[main,...extra];
      const validExtra=url=>/^https?:\/\//i.test(url);
      const chosen=item.collection_cover===true&&selected&&(selected===main||validExtra(selected))?selected:main;
      candidates.forEach((raw,position)=>{
        const url=typeof raw==='string'?raw.trim():'';
        if(!url||seen.has(url)||(position>0&&!validExtra(url)))return;
        seen.add(url);
        const cover=item.collection_cover===true&&url===chosen;
        members.push(position===0?{...item,collection_cover:cover}:{...item,image:url,thumbnail:url,collection_cover:cover,additional_images:[]});
      });
      if(!seen.size)members.push({...item,collection_cover:false});
    });
    return [...groups.values()].map(group => {
      const cover = group.items.find(item => item.collection_cover === true) || group.items[0];
      const titled = group.items.find(item => String(item.collection_title || '').trim());
      const described = group.items.find(item => String(item.collection_description || '').trim());
      return {
        key:group.key,
        items:group.items,
        cover,
        title:String(titled?.collection_title || cover?.collection_title || cover?.title || '未命名专题').trim(),
        description:String(described?.collection_description || cover?.collection_description || cover?.description || '').trim()
      };
    });
  }
  let selectedItem = null;
  let pendingOpen = null; // 首页卡片点击后，跳到栏目页并打开对应详情
  let selectedCollection = null;
  let selectedCollectionIndex = 0;
  const safeURL = value => {
    try {
      const raw=String(value||'').trim();if(!raw)return '';
      const result = new URL(raw, base);
      return /^https?:$/.test(result.protocol) ? result.href : '';
    } catch { return ''; }
  };
  const viewForHash = () => {
    const section = location.hash.slice(1).split('/')[0];
    if (!section || section === 'home') return 'home';
    if (section === 'gallery' || section === 'custom-gallery') return 'gallery';
    if (['portfolio','works','work'].includes(section)) return 'portfolio';
    if (section === 'video') return 'video';
    if (section === 'tags') return 'tags';
    return 'prompts';
  };
  // Generator pages share the host navigation, header search and one retained iframe.
  const GENERATOR_PAGES = {
    library: '标签组合', ai: 'AI 选词', random: '随机组合', characters: '角色库',
    presets: '预设', custom: '新增', settings: '设置'
  };
  const GENERATOR_SEARCH = {library: '搜索提示词（中文 / 英文）', characters: '搜索角色、作品或英文标签', presets: '搜索预设名称、说明'};
  const generatorQueries = {library:'', characters:'', presets:''};
  let activeGeneratorPage = null, previousHeaderSearch = null;
  function generatorPageForHash() {
    const page = location.hash.slice(1).split('/')[1];
    return Object.hasOwn(GENERATOR_PAGES, page) ? page : 'library';
  }
  function generatorApi() {
    try { return $('#promptGenerator')?.contentWindow?.PromptGenerator; } catch { return null; }
  }
  function syncGeneratorFrame() {
    if (viewForHash() !== 'tags') return;
    const page = generatorPageForHash();
    const api = generatorApi();
    if (!api) return;
    api.navigate(page);
    if (Object.hasOwn(GENERATOR_SEARCH, page)) api.search(generatorQueries[page]);
  }
  function setGeneratorHeaderQuery(page, value) {
    const input = $('#q');
    input.value = value;
    $('#qx').hidden = !value;
    input.placeholder = GENERATOR_SEARCH[page] || GENERATOR_SEARCH.library;
    input.setAttribute('aria-label', input.placeholder);
  }
  function showGeneratorPage(page, query) {
    if (!Object.hasOwn(GENERATOR_PAGES, page)) page = 'library';
    if (typeof query === 'string' && Object.hasOwn(generatorQueries, page)) generatorQueries[page] = query;
    const hash = page === 'library' ? '#tags' : '#tags/' + page;
    if (location.hash !== hash) history.pushState(null, '', hash);
    sync();
  }
  function syncGeneratorShell(view) {
    const nav = $('#generatorSubnav');
    nav.hidden = view !== 'tags';
    if (view !== 'tags') {
      if (activeGeneratorPage !== null && previousHeaderSearch) {
        const input = $('#q');
        // The prompt gallery owns and has already initialized its own search.
        if (view !== 'prompts') {
          input.value = previousHeaderSearch.value;
          input.placeholder = previousHeaderSearch.placeholder;
          $('#qx').hidden = !input.value;
        }
        input.setAttribute('aria-label', previousHeaderSearch.label);
      }
      activeGeneratorPage = null;
      previousHeaderSearch = null;
      return;
    }
    const page = generatorPageForHash();
    if (activeGeneratorPage === null) {
      const input = $('#q');
      previousHeaderSearch = {value:input.value, placeholder:input.placeholder, label:input.getAttribute('aria-label') || '搜索'};
    }
    if (activeGeneratorPage !== page) {
      activeGeneratorPage = page;
      setGeneratorHeaderQuery(page, generatorQueries[page] || '');
      window.scrollTo(0,0);
    }
    nav.querySelectorAll('[data-generator-page]').forEach(button => {
      const active = button.dataset.generatorPage === page;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    syncHorizontalCategoryNav($('#generatorFilters'));
    document.documentElement.style.setProperty('--generator-nav-height', nav.offsetHeight + 'px');
    document.title = GENERATOR_PAGES[page] + ' · TAG · 绘影';
    const frame = $('#promptGenerator');
    if (frame && !frame.getAttribute('src')) frame.src = frame.dataset.src;
    syncGeneratorFrame();
  }
  function generatorSearchChanged() {
    let page = generatorPageForHash();
    const value = $('#q').value;
    if (!Object.hasOwn(GENERATOR_SEARCH, page)) {
      // A form page has no searchable collection. Typing searches the tag library instead.
      if (value.trim()) showGeneratorPage('library', value);
      return;
    }
    generatorQueries[page] = value;
    generatorApi()?.search(value);
  }
  function clearGeneratorSearchFromFrame() {
    if (viewForHash() !== 'tags' || generatorPageForHash() !== 'library') return;
    generatorQueries.library = '';
    setGeneratorHeaderQuery('library', '');
  }
  // 每个内容页面只显示自己的分类导航；没有配置分类时不保留空导航行。
  function syncCollectionSubnav(view) {
    const shell = $('#collectionSubnav');
    if (!shell) return;
    const navs = {
      gallery: $('#galleryFilters'),
      portfolio: $('#portfolioFilters'),
      video: $('#videoFilters')
    };
    for (const [name, nav] of Object.entries(navs)) {
      if (!nav) continue;
      nav.hidden = name !== view || nav.dataset.hasCategories !== 'true';
    }
    const active = navs[view];
    shell.hidden = !active || active.hidden;
  }
  function sync() {
    const view = viewForHash();
    document.body.dataset.view = view;
    syncCollectionSubnav(view);
    syncGeneratorShell(view);
    document.querySelectorAll('[data-view-link]').forEach(link => {
      const active = link.dataset.viewLink === view;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (view === 'home') { document.title = '绘影 · AI 摄影与视觉叙事'; loadHome(); }
    if (view === 'gallery') { document.title = '画廊 · 绘影'; load('gallery'); }
    if (view === 'portfolio') { document.title = '作品 · 绘影'; load('portfolio'); }
    if (view === 'video') { document.title = '视频 · 绘影'; load('video'); }

  }
  async function load(view) {
    const state = datasets[view];
    const filtersReady = loadCollectionFilters();
    if (state.items !== null && !state.error) { await filtersReady; if (viewForHash() === view) render(view); }
    if (!state.pending) {
      state.pending = fetch(siteFile(state.path), {cache:'no-store'})
        .then(response => {
          if (!response.ok) throw Error('HTTP ' + response.status);
          return response.json();
        })
        .then(data => {
          state.items = (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []).flat(Infinity).filter(item => item && typeof item === 'object' && !Array.isArray(item));
          state.error = null;
        })
        .catch(error => {
          state.items = [];
          state.error = '读取失败：' + error.message;
          console.warn(state.path, error);
        }).finally(() => { state.pending = null; });
    }
    await Promise.all([state.pending, filtersReady, imageTransformProbe]);
    if (document.body.dataset.view === view) {
      render(view);
      if (pendingOpen && pendingOpen.view === view) {
        const target = state.visible.find(collection => collection.items.some(item => String(item.id) === pendingOpen.id));
        pendingOpen = null;
        if (target) openCard(target);
      }
    }
  }
  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = String(content);
    return node;
  }
  const HORIZONTAL_CATEGORY_NAVS = '.collection-filters, .horizontal-category-nav, [data-horizontal-categories]';
  let horizontalCategoryViewportId = 0;
  let horizontalCategoryDrag = null;
  let ignoreHorizontalCategoryClickUntil = 0;
  const observedCategoryNavs = new WeakSet();
  const observedCategoryViewports = new WeakSet();
  const categoryNavResizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(entries => {
        entries.forEach(entry => {
          const nav = entry.target.matches?.(HORIZONTAL_CATEGORY_NAVS)
            ? entry.target : entry.target.closest?.(HORIZONTAL_CATEGORY_NAVS);
          if (nav) syncHorizontalCategoryNav(nav);
        });
      })
    : null;

  function syncHorizontalCategoryNav(nav) {
    const viewport = nav.querySelector(':scope > .collection-filter-viewport');
    if (!viewport) return;
    const previous = nav.querySelector(':scope > .collection-filter-arrow[data-scroll="prev"]');
    const next = nav.querySelector(':scope > .collection-filter-arrow[data-scroll="next"]');
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const overflow = max > 2;
    nav.classList.toggle('has-overflow', overflow);
    if (previous) {
      previous.hidden = !overflow;
      previous.disabled = viewport.scrollLeft <= 2;
    }
    if (next) {
      next.hidden = !overflow;
      next.disabled = viewport.scrollLeft >= max - 2;
    }
  }

  function enhanceHorizontalCategoryNav(nav, restoreScroll = 0) {
    if (!(nav instanceof HTMLElement)) return;
    let viewport = nav.querySelector(':scope > .collection-filter-viewport');
    if (!viewport) {
      const content = [...nav.childNodes].filter(node =>
        node.nodeType !== Node.TEXT_NODE || node.textContent.trim()
      );
      if (!content.some(node => node.nodeType === Node.ELEMENT_NODE)) return;

      const track = element('div', 'collection-filter-track');
      content.forEach(node => track.append(node));
      viewport = element('div', 'collection-filter-viewport');
      viewport.id = nav.id
        ? nav.id + '-scroll'
        : 'horizontal-category-scroll-' + (++horizontalCategoryViewportId);
      viewport.tabIndex = 0;
      viewport.setAttribute('role', 'group');
      viewport.setAttribute('aria-label', (nav.getAttribute('aria-label') || '分类') + '选项');
      viewport.append(track);

      const previous = element('button', 'collection-filter-arrow');
      previous.type = 'button';
      previous.dataset.scroll = 'prev';
      previous.setAttribute('aria-label', '向左滚动分类');
      previous.setAttribute('aria-controls', viewport.id);
      previous.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
      const next = element('button', 'collection-filter-arrow');
      next.type = 'button';
      next.dataset.scroll = 'next';
      next.setAttribute('aria-label', '向右滚动分类');
      next.setAttribute('aria-controls', viewport.id);
      next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
      nav.replaceChildren(previous, viewport, next);
      viewport.scrollLeft = restoreScroll;
      viewport.addEventListener('scroll', () => syncHorizontalCategoryNav(nav), {passive:true});
      viewport.addEventListener('wheel', event => {
        if (!event.cancelable || event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
        const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientWidth : 1;
        const start = viewport.scrollLeft;
        viewport.scrollLeft += event.deltaY * unit;
        if (viewport.scrollLeft !== start) event.preventDefault();
      }, {passive:false});
    } else {
      // 允许未来页面在已初始化的菜单上继续追加分类按钮，自动收进滚动轨道。
      const track = viewport.querySelector(':scope > .collection-filter-track');
      if (track) {
        [...nav.children].filter(node =>
          node !== viewport && !node.classList.contains('collection-filter-arrow')
        ).forEach(node => track.append(node));
      }
    }

    if (nav.dataset.horizontalNavEvents !== 'true') {
      nav.addEventListener('click', event => {
        const arrow = event.target.closest('.collection-filter-arrow');
        if (!arrow) return;
        const scroller = nav.querySelector(':scope > .collection-filter-viewport');
        if (!scroller) return;
        scroller.scrollBy({
          left: (arrow.dataset.scroll === 'next' ? 1 : -1) * Math.max(180, scroller.clientWidth * .78),
          behavior: 'smooth'
        });
      });
      nav.dataset.horizontalNavEvents = 'true';
    }
    if (categoryNavResizeObserver) {
      if (!observedCategoryNavs.has(nav)) {
        categoryNavResizeObserver.observe(nav);
        observedCategoryNavs.add(nav);
      }
      if (!observedCategoryViewports.has(viewport)) {
        categoryNavResizeObserver.observe(viewport);
        observedCategoryViewports.add(viewport);
      }
    }
    syncHorizontalCategoryNav(nav);
  }

  function scanHorizontalCategoryNavs(root = document) {
    const navs = [];
    if (root instanceof Element && root.matches(HORIZONTAL_CATEGORY_NAVS)) navs.push(root);
    if (root.querySelectorAll) navs.push(...root.querySelectorAll(HORIZONTAL_CATEGORY_NAVS));
    navs.forEach(nav => enhanceHorizontalCategoryNav(nav));
  }

  function renderCollectionFilterNav(filters, categories, selected, onSelect) {
    const oldViewport = filters.querySelector(':scope > .collection-filter-viewport');
    const scrollLeft = oldViewport?.scrollLeft || 0;
    filters.dataset.hasCategories = String(categories.length > 0);
    filters.replaceChildren();
    [{name:'全部', count:null}, ...categories].forEach(({name:category, count}) => {
      const chip = element('button', category === selected ? 'active' : '', count === null ? category : category + ' · ' + count);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(category === selected));
      chip.onclick = () => onSelect(category);
      filters.append(chip);
    });
    enhanceHorizontalCategoryNav(filters, scrollLeft);
    syncCollectionSubnav(viewForHash());
  }

  // 通用增强：以后新增的页面只要使用 .collection-filters、
  // .horizontal-category-nav 或 data-horizontal-categories，就自动获得相同交互。
  const categoryNavObserver = new MutationObserver(records => {
    records.forEach(record => {
      const target = record.target.nodeType === Node.ELEMENT_NODE
        ? record.target : record.target.parentElement;
      const owner = target?.closest?.(HORIZONTAL_CATEGORY_NAVS);
      if (owner) enhanceHorizontalCategoryNav(owner);
      record.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) scanHorizontalCategoryNavs(node);
      });
    });
  });
  categoryNavObserver.observe(document.documentElement, {childList:true, subtree:true});
  scanHorizontalCategoryNavs();

  document.addEventListener('pointerdown', event => {
    const viewport = event.target.closest?.('.collection-filter-viewport');
    if (!viewport || event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('.collection-filter-arrow')) return;
    horizontalCategoryDrag = {viewport, startX:event.clientX, startScroll:viewport.scrollLeft, moved:false};
    viewport.classList.add('dragging');
  });
  document.addEventListener('pointermove', event => {
    if (!horizontalCategoryDrag) return;
    const dx = event.clientX - horizontalCategoryDrag.startX;
    if (Math.abs(dx) > 4) horizontalCategoryDrag.moved = true;
    if (horizontalCategoryDrag.moved) {
      horizontalCategoryDrag.viewport.scrollLeft = horizontalCategoryDrag.startScroll - dx;
      event.preventDefault();
    }
  });
  function finishHorizontalCategoryDrag() {
    if (!horizontalCategoryDrag) return;
    horizontalCategoryDrag.viewport.classList.remove('dragging');
    if (horizontalCategoryDrag.moved) ignoreHorizontalCategoryClickUntil = performance.now() + 250;
    horizontalCategoryDrag = null;
  }
  document.addEventListener('pointerup', finishHorizontalCategoryDrag);
  document.addEventListener('pointercancel', finishHorizontalCategoryDrag);
  document.addEventListener('click', event => {
    if (performance.now() < ignoreHorizontalCategoryClickUntil && event.target.closest?.('.collection-filter-viewport')) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('resize', () => scanHorizontalCategoryNavs());
  // 只显示当前有可见内容的分类，并带数量；空分类不再出现死胡同按钮。
  function visibleCategories(view, counts, adultAllowed) {
    const rules = new Map();
    for (const rule of collectionFilters[view]) {
      const name = String(rule?.name || '').trim();
      if (name && !rules.has(name)) rules.set(name, rule.adult === true);
    }
    return [...rules]
      .filter(([name, adult]) => (adultAllowed || !adult) && counts.get(name) > 0)
      .map(([name]) => ({name, count:counts.get(name)}));
  }
  function renderVideoCollection() {
    const state = datasets.video;
    const grid = $('#videoMasonry');
    const filters = $('#videoFilters');
    const empty = $('#videoEmpty');
    if (!state || !grid || !filters || !empty) return;

    const items = (state.items || []).filter(item => !isDraftItem(item));
    const adultAllowed = document.body.classList.contains('adult');
    const available = adultAllowed ? items : items.filter(item => !isAdultItem(item));
    const adultHidden = items.length - available.length;
    const videoCounts = new Map();
    for (const item of available) videoCounts.set(itemCategory(item), (videoCounts.get(itemCategory(item)) || 0) + 1);
    const categories = visibleCategories('video', videoCounts, adultAllowed);
    if (state.filter !== '全部' && !categories.some(category => category.name === state.filter)) state.filter = '全部';

    renderCollectionFilterNav(filters, categories, state.filter, category => {
      state.filter = category;
      renderVideoCollection();
    });

    const query = ($('#q')?.value || '').trim().toLowerCase();
    state.visible = available.filter(item => {
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const terms = [item.title, itemCategory(item), item.description, item.prompt_zh, item.prompt_en, ...tags].join(' ').toLowerCase();
      return (state.filter === '全部' || itemCategory(item) === state.filter) && (!query || terms.includes(query));
    });

    $('#videoCount').textContent = state.visible.length + ' 个视频' + (adultHidden ? ' · ' + adultHidden + ' 个 R18 已隐藏' : '');
    grid.replaceChildren();

    state.visible.forEach(item => {
      const title = item.title || '未命名视频';
      const card = element('article', 'masonry-card video-card');
      const visual = element('div', 'masonry-visual video-visual');
      const rawVideo = item.video_url || item.video || item.src || '';
      const videoUrl = rawVideo ? safeURL(rawVideo) : '';
      const rawPoster = item.thumbnail || item.cover || item.image || '';
      const posterUrl = rawPoster ? safeURL(rawPoster) : '';

      if (videoUrl) {
        const player = document.createElement('video');
        player.controls = true;
        player.preload = 'metadata';
        player.playsInline = true;
        player.src = videoUrl;
        player.setAttribute('aria-label', title);
        if (posterUrl) player.poster = posterUrl;
        const fallback = element('span', 'masonry-image-error', '视频无法播放，请检查视频直链是否可访问');
        fallback.hidden = true;
        player.onerror = () => { player.hidden = true; fallback.hidden = false; };
        visual.append(player, fallback);
      } else if (posterUrl) {
        const image = element('img');
        setImageSource(image, posterUrl, 640);
        image.alt = title;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        visual.append(image, element('span', 'video-missing-source', '尚未填写视频地址'));
      } else {
        visual.append(element('span', 'masonry-image-error', '请为这条视频填写 video_url 和封面地址'));
      }

      if (item.demo) visual.append(element('span', 'masonry-demo', '示例 · 可替换'));
      const caption = element('span', 'masonry-caption');
      caption.append(element('span', 'masonry-cat', itemCategory(item)));
      caption.append(element('strong', '', title));
      if (item.description) caption.append(element('span', 'masonry-description', item.description));
      card.append(visual, caption);

      const prompt = item.prompt_zh || item.prompt_en;
      if (prompt) {
        const details = element('details', 'video-prompt');
        details.append(element('summary', '', '查看视频提示词'));
        details.append(element('p', '', prompt));
        card.append(details);
      }
      grid.append(card);
    });

    empty.hidden = state.visible.length > 0;
    if (!state.visible.length) {
      empty.replaceChildren();
      if (state.error) {
        empty.append(element('strong', '', '视频内容读取失败'));
        empty.append(element('p', '', '请稍后刷新页面重试。'));
      } else if (items.length && adultHidden === items.length && !adultAllowed) {
        empty.append(element('strong', '', '当前视频均被 R18 开关隐藏'));
        empty.append(element('p', '', '如已年满 18 岁，可使用页面顶部 R18 开关查看。'));
      } else if (items.length && query) {
        empty.append(element('strong', '', '没有找到匹配的视频'));
        empty.append(element('p', '', '试试其他搜索词，或清空顶部搜索框。'));
      } else if (items.length) {
        empty.append(element('strong', '', '这个分类暂时没有视频'));
        empty.append(element('p', '', '切换到“全部”继续浏览。'));
      } else {
        empty.append(element('strong', '', '视频正在筹备中'));
        empty.append(element('p', '', '先去画廊和作品逛逛，视频上线后会出现在这里。'));
      }
    }
  }
  function render(view, keepShown = false) {
    if (view === 'video') { renderVideoCollection(); return; }
    const state = datasets[view];
    const grid = $('#' + view + 'Masonry');
    const filters = $('#' + view + 'Filters');
    const empty = $('#' + view + 'Empty');
    const items = (state.items || []).filter(item => !isDraftItem(item));
    const adultAllowed = document.body.classList.contains('adult');
    const available = adultAllowed ? items : items.filter(item => !isAdultItem(item));
    const adultHidden = items.length - available.length;
    const grouped = groupImageCollections(available);
    // 分类按钮只显示有可见内容的分类并带数量（按专题计），空分类不出现。
    const collectionCounts = new Map();
    for (const collection of grouped) {
      for (const name of new Set(collection.items.map(itemCategory))) {
        collectionCounts.set(name, (collectionCounts.get(name) || 0) + 1);
      }
    }
    const categories = visibleCategories(view, collectionCounts, adultAllowed);
    if (state.filter !== '全部' && !categories.some(category => category.name === state.filter)) state.filter = '全部';
    renderCollectionFilterNav(filters, categories, state.filter, category => {
      state.filter = category;
      render(view);
    });
    const query = ($('#q')?.value || '').trim().toLowerCase();
    state.visible = grouped.filter(collection => {
      const terms = [
        collection.title, collection.description,
        ...collection.items.flatMap(item => [
          item.title, itemCategory(item), item.description, item.prompt_zh, item.prompt_en,
          ...(Array.isArray(item.tags) ? item.tags : [])
        ])
      ].join(' ').toLowerCase();
      const categoryMatch = state.filter === '全部' || collection.items.some(item => itemCategory(item) === state.filter);
      return categoryMatch && (!query || terms.includes(query));
    });
    if (!keepShown) state.shown = PAGE_SIZE;
    const visibleImageCount = state.visible.reduce((sum, collection) => sum + collection.items.length, 0);
    $('#' + view + 'Count').textContent = state.visible.length + ' 个专题 · ' + visibleImageCount + ' 张图片' + (adultHidden ? ' · ' + adultHidden + ' 张 R18 已隐藏' : '');
    grid.replaceChildren();
    const width = grid.getBoundingClientRect().width;
    const columnCount = width >= 1020 ? 6 : width >= 830 ? 5 : width >= 620 ? 4 : width >= 420 ? 3 : 2;
    state.columnCount = columnCount;
    grid.style.setProperty('--masonry-columns', String(columnCount));
    const columns = Array.from({length: columnCount}, () => element('div', 'masonry-column'));
    grid.append(...columns);
    state.visible.slice(0, state.shown).forEach((collection, index) => {
      const cover = collection.cover;
      const title = collection.title || '未命名专题';
      const button = element('button', 'masonry-card collection-set-card');
      button.type = 'button';
      button.setAttribute('aria-label', '查看 ' + title + ' 专题，共 ' + collection.items.length + ' 张图片');
      button.onclick = () => openCard(collection);
      const visual = element('span', 'masonry-visual');
      const url = safeURL(cover.image || cover.thumbnail);
      const error = element('span', 'masonry-image-error', '图片暂时无法加载，点击查看专题');
      error.hidden = !!url;
      if (url) {
        const image = document.createElement('img');
        image.alt = title;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        const thumb = thumbURL(url, 480);
        image.onerror = thumb !== url
          ? () => { image.onerror = () => {image.hidden = true; error.hidden = false; visual.classList.add('image-failed');}; image.src = url; }
          : () => {image.hidden = true; error.hidden = false; visual.classList.add('image-failed');};
        image.src = thumb;
        visual.append(image);
      }
      visual.append(error);
      if (collection.items.length > 1) visual.append(element('span', 'masonry-set-count', collection.items.length + ' 张'));
      if (cover.demo) visual.append(element('span', 'masonry-demo', '示例 · 可替换'));
      const caption = element('span', 'masonry-caption');
      caption.append(element('span', 'masonry-cat', itemCategory(cover)));
      caption.append(element('strong', '', title));
      const excerpt = collection.description || (collection.items.length > 1 ? collection.items.length + ' 张同组作品' : cover.description || '');
      if (excerpt) caption.append(element('span', 'masonry-description', excerpt));
      button.append(visual, caption);
      columns[index % columnCount].append(button);
    });
    const more = $('#' + view + 'More');
    if (more) {
      const remaining = state.visible.length - state.shown;
      more.hidden = remaining <= 0;
      if (remaining > 0) {
        const button = more.querySelector('button');
        button.textContent = '加载更多（还剩 ' + remaining + ' 个）';
        button.onclick = () => { state.shown += PAGE_SIZE; render(view, true); };
      }
    }
    empty.hidden = state.visible.length > 0;
    if (!state.visible.length) {
      empty.replaceChildren();
      if (state.error) {
        empty.append(element('strong', '', '内容读取失败'));
        empty.append(element('p', '', '请稍后刷新页面重试。'));
      } else if (items.length && adultHidden === items.length && !adultAllowed) {
        empty.append(element('strong', '', '当前图片已被 R18 开关隐藏'));
        empty.append(element('p', '', '如已年满 18 岁，可使用页面顶部 R18 开关查看这部分素材。'));
      } else if (items.length && query) {
        empty.append(element('strong', '', '没有找到匹配的内容'));
        empty.append(element('p', '', '试试其他搜索词，或清空顶部搜索框。'));
      } else if (items.length) {
        empty.append(element('strong', '', '这个分类暂时没有内容'));
        empty.append(element('p', '', '切换到“全部”继续浏览。'));
      } else if (view === 'portfolio') {
        empty.append(element('strong', '', '作品集，等待第一幅创作。'));
        empty.append(element('p', '', '新作品上线后会出现在这里。'));
      } else {
        empty.append(element('strong', '', '画廊还没有图片'));
        empty.append(element('p', '', '新图片上线后会出现在这里。'));
      }
    }
  }
  const promptPanels = [
    {wrap:$('#collectionDialogPromptWrap'), box:$('#collectionDialogPromptBox'), text:$('#collectionDialogPrompt'), toggle:$('#collectionDialogPromptToggle')},
    {wrap:$('#collectionDialogEnWrap'), box:$('#collectionDialogEnBox'), text:$('#collectionDialogPromptEn'), toggle:$('#collectionDialogEnToggle')}
  ];
  function resetPromptPanel(panel, content) {
    panel.wrap.hidden = !content;
    panel.text.textContent = content || '';
    panel.box.classList.remove('expanded', 'is-overflowing');
    panel.box.scrollTop = 0;
    panel.toggle.hidden = true;
    panel.toggle.textContent = '展开全文';
    panel.toggle.setAttribute('aria-expanded', 'false');
  }
  function updatePromptOverflow() {
    for (const panel of promptPanels) {
      if (panel.wrap.hidden || panel.box.classList.contains('expanded')) continue;
      const overflowing = panel.box.scrollHeight > panel.box.clientHeight + 2;
      panel.toggle.hidden = !overflowing;
      panel.box.classList.toggle('is-overflowing', overflowing);
    }
  }
  for (const panel of promptPanels) {
    panel.toggle.onclick = () => {
      const expanded = panel.box.classList.toggle('expanded');
      panel.box.classList.toggle('is-overflowing', !expanded);
      if (!expanded) panel.box.scrollTop = 0;
      panel.toggle.textContent = expanded ? '收起内容' : '展开全文';
      panel.toggle.setAttribute('aria-expanded', String(expanded));
    };
  }
  window.addEventListener('resize', () => {
    if ($('#collectionDialog').open) requestAnimationFrame(updatePromptOverflow);
  });
  function renderReferenceImages(value) {
    const wrap = $('#collectionDialogReferencesWrap');
    const grid = $('#collectionDialogReferences');
    grid.replaceChildren();
    const entries = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
    const urls = entries.map(entry => typeof entry === 'string' ? entry : entry?.url || '').map(safeURL).filter(Boolean);
    wrap.hidden = !urls.length;
    $('#collectionDialogReferenceCount').textContent = urls.length ? `${urls.length} 张` : '';
    urls.forEach((url, index) => {
      const link = element('a', 'collection-reference-card');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `在新标签页查看参考图 ${index + 1}`);
      const image = document.createElement('img');
      setImageSource(image, url, 480);
      image.alt = `参考图 ${index + 1}`;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      const fallback = element('span', 'collection-reference-fallback', '图片无法加载');
      fallback.hidden = true;
      image.onerror = () => { image.hidden = true; fallback.hidden = false; };
      link.append(image, fallback, element('span', 'collection-reference-caption', `参考图 ${String(index + 1).padStart(2, '0')}`));
      grid.append(link);
    });
  }
  function renderCollectionDialogThumbnails() {
    const wrap = $('#collectionDialogGalleryWrap');
    const grid = $('#collectionDialogThumbnails');
    const items = selectedCollection?.items || [];
    grid.replaceChildren();
    wrap.hidden = items.length <= 1;
    items.forEach((item, index) => {
      const button = element('button', 'collection-dialog-thumb' + (index === selectedCollectionIndex ? ' active' : ''));
      button.type = 'button';
      button.dataset.index = String(index);
      button.setAttribute('aria-label', '查看第 ' + (index + 1) + ' 张图片');
      const url = safeURL(item.image || item.thumbnail);
      if (url) {
        const image = document.createElement('img');
        setImageSource(image, url, 240);
        image.alt = item.title || '专题图片 ' + (index + 1);
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        button.append(image);
      } else {
        button.append(element('span', '', '图片 ' + (index + 1)));
      }
      button.onclick = () => {
        selectedCollectionIndex = index;
        renderCollectionDialogImage();
      };
      grid.append(button);
    });
  }
  function renderCollectionDialogImage() {
    if (!selectedCollection?.items?.length) return;
    const items = selectedCollection.items;
    const item = items[selectedCollectionIndex];
    selectedItem = item;
    const url = safeURL(item.image || item.thumbnail);
    const image = $('#collectionDialogImage');
    image.hidden = !url;
    if (url) setImageSource(image, url, 1280, 82); else image.removeAttribute('src');
    image.alt = item.title || '图片';
    $('#collectionDialogImageFallback').hidden = !!url;
    $('#collectionDialogCategory').textContent = itemCategory(item);
    $('#collectionDialogTitle').textContent = item.title || selectedCollection.title || '未命名专题';
    $('#collectionDialogDescription').textContent = selectedCollection.description || item.description || '';
    const indexText = String(selectedCollectionIndex + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    $('#collectionDialogIndex').textContent = indexText;
    $('#collectionDialogImageIndex').textContent = indexText;
    $('#collectionDialogImageIndex').hidden = items.length <= 1;
    $('#collectionDialogPrev').hidden = items.length <= 1;
    $('#collectionDialogNext').hidden = items.length <= 1;
    resetPromptPanel(promptPanels[0], item.prompt_zh);
    resetPromptPanel(promptPanels[1], item.prompt_en);
    renderReferenceImages(item.reference_images);
    $('#collectionDialogTags').replaceChildren();
    const tags = Array.isArray(item.tags) ? item.tags : [];
    $('#collectionDialogTagsWrap').hidden = !tags.length;
    tags.forEach(tag => $('#collectionDialogTags').append(element('span', '', tag)));
    const link = $('#collectionDialogSource');
    link.href = url || '#';
    link.hidden = !url;
    $('#collectionDialogFeedback').textContent = '';
    $('#collectionDialogCopy').onclick = async () => {
      const prompt = item.prompt_zh || item.prompt_en;
      if (!prompt) { $('#collectionDialogFeedback').textContent = '这张图片尚未填写提示词'; return; }
      try {
        await navigator.clipboard.writeText(prompt);
        $('#collectionDialogFeedback').textContent = '提示词已复制';
      } catch {
        $('#collectionDialogFeedback').textContent = '复制失败，请手动选择提示词复制';
      }
    };
    $('#collectionDialogThumbnails').querySelectorAll('.collection-dialog-thumb').forEach((thumb, index) => {
      thumb.classList.toggle('active', index === selectedCollectionIndex);
      thumb.setAttribute('aria-current', index === selectedCollectionIndex ? 'true' : 'false');
    });
    requestAnimationFrame(updatePromptOverflow);
  }
  function moveCollectionImage(direction) {
    const length = selectedCollection?.items?.length || 0;
    if (length < 2) return;
    selectedCollectionIndex = (selectedCollectionIndex + direction + length) % length;
    renderCollectionDialogImage();
  }
  function openCard(collection) {
    if (!collection?.items?.length) return;
    selectedCollection = collection;
    selectedCollectionIndex = Math.max(0, collection.items.indexOf(collection.cover));
    const dialog = $('#collectionDialog');
    renderCollectionDialogThumbnails();
    renderCollectionDialogImage();
    if (!dialog.open) dialog.showModal();
    $('.collection-dialog-copy').scrollTop = 0;
    requestAnimationFrame(updatePromptOverflow);
  }
  $('#collectionDialogImage').onerror = () => {
    $('#collectionDialogImage').hidden = true;
    $('#collectionDialogImageFallback').hidden = false;
  };
  $('#collectionDialogClose').onclick = () => $('#collectionDialog').close();
  $('#collectionDialogPrev').onclick = () => moveCollectionImage(-1);
  $('#collectionDialogNext').onclick = () => moveCollectionImage(1);
  $('#collectionDialog').onclick = event => {
    if (event.target === $('#collectionDialog')) event.target.close();
  };
  $('#collectionDialog').addEventListener('close', () => {
    selectedItem = null;
    selectedCollection = null;
    selectedCollectionIndex = 0;
  });
  document.addEventListener('keydown', event => {
    if (!$('#collectionDialog').open || !selectedCollection || selectedCollection.items.length < 2) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); moveCollectionImage(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); moveCollectionImage(1); }
  });
  const search = $('#q');
  search.addEventListener('input', () => {
    const view = viewForHash();
    if (view === 'tags') { generatorSearchChanged(); return; }
    if (datasets[view]) render(view);
    if (view === 'home' && search.value.trim()) {
      const term = search.value;
      location.hash = '#pose';
      setTimeout(() => {
        search.value = term;
        search.dispatchEvent(new Event('input', {bubbles:true}));
      }, 50);
    }
  });
  $('#qx').addEventListener('click', () => {
    const view = viewForHash();
    if (view === 'tags') { setTimeout(generatorSearchChanged, 0); return; }
    if (datasets[view]) setTimeout(() => render(view), 0);
  });
  $('#qDone').onclick = () => search.blur();
  window.addEventListener('resize', () => {
    const view = viewForHash();
    const state = datasets[view];
    if (!state || state.items === null) return;
    const width = $('#' + view + 'Masonry').getBoundingClientRect().width;
    const columns = width >= 1020 ? 6 : width >= 830 ? 5 : width >= 620 ? 4 : width >= 420 ? 3 : 2;
    if (columns !== state.columnCount) render(view, true);
  });
  function refreshAdult() {
    if (selectedCollection?.items.some(isAdultItem) && !document.body.classList.contains('adult') && $('#collectionDialog').open) {
      $('#collectionDialog').close();
    }
    const view = viewForHash();
    if (datasets[view]?.items !== null && datasets[view]?.items !== undefined) render(view);
  }
  // 主导航改为即时更新历史记录和视图，避免旧提示词页异步路由抢走首次点击。
  document.querySelectorAll('[data-view-link]').forEach(link => {
    if (link.dataset.viewLink === 'prompts') return;
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = link.getAttribute('href');
      if (!target || !target.startsWith('#')) return;
      event.preventDefault();
      if (location.hash !== target) history.pushState(null, '', target);
      sync();
    });
  });
  window.addEventListener('hashchange', sync);
  window.addEventListener('popstate', sync);
  $('#generatorFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-generator-page]');
    if (button) showGeneratorPage(button.dataset.generatorPage);
  });
  $('#promptGenerator').addEventListener('load', syncGeneratorFrame);
  new ResizeObserver(() => {
    const nav = $('#generatorSubnav');
    if (!nav.hidden) document.documentElement.style.setProperty('--generator-nav-height', nav.offsetHeight + 'px');
  }).observe($('#generatorSubnav'));
  // 首页内容区：最新作品 + 画廊精选（只展示非成人、非草稿内容），点击直达详情。
  let homeLoaded = false;
  async function loadHome() {
    if (homeLoaded || !$('#homeWorks')) return;
    homeLoaded = true;
    const fetchItems = view => fetch(siteFile(datasets[view].path))
      .then(response => response.ok ? response.json() : [])
      .then(data => (Array.isArray(data) ? data : []).filter(item => item && typeof item === 'object'))
      .catch(() => []);
    const [works, gallery] = await Promise.all([fetchItems('portfolio'), fetchItems('gallery'), imageTransformProbe]);
    const publicWorks = works.filter(item => !isDraftItem(item));
    const publicGallery = gallery.filter(item => !isDraftItem(item));
    const worksEl = $('#homeStatWorks'), galleryEl = $('#homeStatGallery');
    if (worksEl && publicWorks.length) worksEl.textContent = publicWorks.length;
    if (galleryEl && publicGallery.length) galleryEl.textContent = publicGallery.length;
    const renderHomeCards = (container, items, view) => {
      if (!container) return;
      container.replaceChildren();
      items.forEach(item => {
        const card = element('button', 'home-card');
        card.type = 'button';
        const url = safeURL(item.image || item.thumbnail);
        if (url) {
          const image = document.createElement('img');
          image.alt = item.title || '';
          image.loading = 'lazy';
          image.decoding = 'async';
          image.referrerPolicy = 'no-referrer';
          setImageSource(image, url, 480);
          card.append(image);
        }
        const caption = element('span', 'home-card-caption');
        caption.append(element('span', 'masonry-cat', itemCategory(item)));
        caption.append(element('strong', '', item.title || '未命名'));
        card.append(caption);
        card.onclick = () => {
          const search = $('#q');
          if (search) { search.value = ''; const clear = $('#qx'); if (clear) clear.hidden = true; }
          datasets[view].filter = '全部';
          pendingOpen = {view, id:String(item.id)};
          location.hash = '#' + view;
          if (viewForHash() === view) load(view);
        };
        container.append(card);
      });
      const block = container.closest('.home-block');
      if (block) block.hidden = !items.length;
    };
    renderHomeCards($('#homeWorks'), publicWorks.filter(item => !isAdultItem(item)).slice(0, 8), 'portfolio');
    renderHomeCards($('#homeGallery'), publicGallery.filter(item => !isAdultItem(item) && String(item.prompt_zh || '').trim()).slice(0, 8), 'gallery');
  }
  // 视频栏目没有内容时隐藏导航入口；添加第一条视频后自动出现。
  async function syncVideoNav() {
    const link = document.querySelector('[data-view-link="video"]');
    if (!link) return;
    try {
      const response = await fetch(siteFile(datasets.video.path));
      const data = response.ok ? await response.json() : [];
      const count = (Array.isArray(data) ? data : []).filter(item => item && !isDraftItem(item)).length;
      link.hidden = count === 0 && viewForHash() !== 'video';
    } catch { /* 读取失败时保持入口可见 */ }
  }
  window.SITE_SHELL = {sync, refreshAdult, syncGeneratorFrame, showGeneratorPage, clearGeneratorSearchFromFrame};
  sync();
  syncVideoNav();
})();
