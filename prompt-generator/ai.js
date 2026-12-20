
/* ===== js/ai.js ===== */
/* =====================================================================
   ai.js · 浏览器里的「AI 选词」工具循环
   ---------------------------------------------------------------------
   和 server.mjs 里的 chatWithTools 是同一套逻辑，区别只在于：
   这里直接由浏览器 POST 到 OpenAI 兼容接口（DeepSeek 允许 file:// 的
   跨域请求，Origin: null），所以不需要本地服务也能用。
   ===================================================================== */
(function () {
  'use strict';

  const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

  /* ---------------- 1. 把页面里已经载入的标签库整理成检索用的结构 ---------------- */

  let LIB = null;

  function buildLibrary() {
    if (LIB) return LIB;
    const tags = [];
    const seen = new Set();
    const cats = [];
    (window.PG_TAGS || []).forEach(cat => {
      cats.push({ id: cat.id, name: cat.name, icon: cat.icon });
      String(cat.tags || '').split('\n').forEach(line => {
        const t = line.trim();
        if (!t) return;
        const i = t.indexOf('|');
        const en = (i < 0 ? t : t.slice(0, i)).trim();
        const zh = i < 0 ? '' : t.slice(i + 1).trim();
        const k = norm(en);
        if (!en || seen.has(k)) return;
        seen.add(k);
        tags.push({ en, zh, key: k, cat: cat.id, catName: cat.name });
      });
    });
    const chars = (window.PG_CHARACTERS || []).map(c => ({
      name: c.name, tag: c.tag, zh: c.charZh || c.name, game: c.game,
      auto: String(c.auto || '').split(';').map(s => s.trim()).filter(Boolean)
    }));
    /* Danbooru 热门词库（data/danbooru-hot.js 提供）：tag → post 数，别名 → 正式名 */
    const DB = (typeof window !== 'undefined' && window.PG_DANBOORU) || null;
    const hot = new Map();
    const aliasOf = new Map();
    if (DB) {
      Object.keys(DB.count || {}).forEach(k => hot.set(k, DB.count[k]));
      Object.keys(DB.alias || {}).forEach(k => aliasOf.set(k, DB.alias[k]));
    }
    LIB = {
      tags, chars, cats, hot, aliasOf,
      byKey: new Map(tags.map(t => [t.key, t])),
      charByKey: new Map(chars.filter(c => c.tag).map(c => [norm(c.tag), c]))
    };
    return LIB;
  }

  /* ---- Danbooru 词库查询：tag 用下划线写法查，展示用空格 ---- */
  const dbKey = s => String(s || '').trim().toLowerCase().replace(/[\s]+/g, '_');
  function dbCount(tag) {
    const L = buildLibrary();
    if (!L.hot.size) return -1;
    const k = dbKey(tag);
    if (L.hot.has(k)) return L.hot.get(k);
    const canon = L.aliasOf.get(k);
    if (canon && L.hot.has(canon)) return L.hot.get(canon);
    return 0;            /* 0 = 词库里有这份数据，但没收录这个 tag（多半是生造或极少用） */
  }
  function dbCanon(tag) {
    const L = buildLibrary();
    const k = dbKey(tag);
    if (L.hot.has(k)) return String(tag).trim();
    const c = L.aliasOf.get(k);
    return c ? c.replace(/_/g, ' ') : '';
  }
  function hotStars(n) {
    if (n < 0) return '';
    if (n >= 100000) return '★★★';
    if (n >= 20000) return '★★';
    if (n >= 3000) return '★';
    if (n > 0) return '·';
    return '?';
  }
  function hotText(tag) {
    const n = dbCount(tag);
    if (n < 0) return '';
    return `${hotStars(n)}${n ? ' ' + n : ' 未收录'}`;
  }

  /* 每个分类抽几个代表作，让模型知道库里有什么，又不至于烧 token */
  function catalogSummary(perCat) {
    const L = buildLibrary();
    const map = new Map();
    L.tags.forEach(t => {
      if (!map.has(t.cat)) map.set(t.cat, { name: t.catName, items: [] });
      const b = map.get(t.cat);
      if (b.items.length < (perCat || 14)) b.items.push(t.en);
    });
    return [...map.entries()].map(([, b]) => `- ${b.name}：${b.items.join('、')}`).join('\n');
  }

  function systemPrompt(opts) {
    const online = !(opts && opts.online === false);
    const L = buildLibrary();
    const hotTotal = L.hot ? L.hot.size : 0;
    const head = `你是一个动漫绘图提示词（prompt）助手，服务于本地标签库工具 Prompt Forge。

标签库共 ${L.tags.length} 条标签，分为这些分类：
${catalogSummary()}

此外还有一份 Danbooru 热门词库（${hotTotal} 条，带真实使用量 post 数）。用 tag_stats 可以一次查一批 tag 的真实热度、规范写法（正式名 vs 别名）和是否真的存在。

────────────────────────────────
1. 工作方式
- 用户用中文描述画面。先用 search_tags 检索（可换关键词、换分类），整轮最多 8 次；查到能用的就停下，进入 finish，不要为同一个意思反复换词。
- 想确认「这个 tag 是不是常用」「有没有更规范的名字」，用 tag_stats 一次查一批（最多 12 个），别猜。
- 用户提出修改（加/减/换风格/换角色）时，在上一轮结果基础上调整，再 finish。
- 不要输出 JSON 给用户，用户只看 finish 里的 reply。

2. positive 按固定顺序分组（组内按重要度排）
① 质量/风格 —— 最多 4 个，且必须和画面气质相符（写实别堆 anime coloring，赛博朋克别堆 pastel colors）
② 画师（可选，用户点名才加）
③ 角色 —— 角色标签 + 外观（发色/发型/瞳色/兽耳/尾/特殊标记）。外观只能来自角色库 auto 列表、查证结果或用户描述，不许凭空编。
④ 体格/身材 —— 身高体型、肌肉、胸围、体型差；两人同框时加 size difference / height difference。
⑤ 服装 —— 上装→下装→袜→鞋→配饰，写具体版型和材质（loose oversized plain white t-shirt 远好过 shirt）。
⑥ 表情/状态 —— 情绪 + 生理反应（blush、sweat、half-closed eyes、parted lips）。
⑦ 互动/姿势 —— 写「谁对谁做什么」，用 danbooru 动作用语：grabbing another's breast、licking ear、hug from behind、grabbing from behind、spread legs、hand on another's cheek。
⑧ 场景/光影/镜头 —— 环境、光源方向、景别（close-up / upper body / cowboy shot / full body）、构图。
⑨ 多角色时必须分段：每个角色单独一组，组间在 positive 数组里插一个空字符串 "" 作为换行标记（例如 [...通用, "", "amiya (arknights)", "brown hair", ..., "", "suzuran (arknights)", "fox ears", ...]）。后面跟这个角色专属的外观、体型、服装、表情、动作。共用部分（房间、光影、镜头、两人之间的互动）放在最后的公共段。这样用户一眼就能看清每个角色身上是什么词。

3. 权重规则（照做，不要全句加权）
- 默认 1.0，不加权重。
- 只有下面三类才加权，写法 (tag:1.2)：
  a) 用户明确强调、但模型容易忽略的关键动作 → 1.15~1.3
  b) tag_stats 显示使用量 < 3000 的稀有 tag，且承载画面关键信息 → 1.2~1.4
  c) 互斥概念里必须压住对方的（比如要贫乳，就不能被默认大胸盖掉）→ 1.15~1.25
- 带权重的标签通常 3~6 个，最多不超过 6 个。第 2 条 ⑦ 的动作里至少要有一条带权重——画面里最基本的「谁在做什么」不强调，模型就容易糊掉。纯静物/纯氛围画面可以少加，但要在 reply 里说清为什么没加。
- 只用 (tag:1.2) 这一种写法，不要 [[tag]]、{tag}、[tag:1.2]。写成字符串放进数组就是 "(abs:1.2)"。
- 写法示例（照这个形状给 positive）：
  ["2girls","size difference","", "amiya (arknights)","brown hair","muscular_female","(abs:1.2)","large breasts","", "suzuran (arknights)","petite","(flat chest:1.2)","", "(hug from behind:1.1)","(licking ear:1.3)","soft lighting","upper body"]
  注意：权重写在标签内部的括号里，不要在数组里另开字段；分段用空字符串。

4. 反八股（硬性）
- 不要每次都给同一套万能组合：masterpiece / best quality / 1girl / solo / looking at viewer / depth of field / cinematic lighting 连续出现，就是八股。只有真的贴合这张画面时才用。
- positive 里至少 1/3 的标签必须承载用户描述里的具体信息（具体动作、具体服装、具体关系、具体场景），不能全是放之四海皆准的词。
- 不要输出没有信息量的词：beautiful、detailed、high quality、great、stunning、nice、perfect。
- 人数要明确：2girls / 3girls / multiple girls，且不能与 1girl、solo 同时出现。
- 互斥检查（同一组只留一个）：small breasts ↔ huge breasts；smile ↔ crying；eyes closed ↔ looking at viewer；from behind ↔ facing viewer；standing ↔ sitting。
- 同一个动作只能有一种说法：reaching towards viewer 和 outstretched arm 二选一；holding sword 和 holding weapon 也要去重。同义反复会把画面往模板脸上推。
- 库里 text 分类的复合动作句子只是模板：语义和画面不一致就别用（比如「踮脚去够高处的架子」不能拿来表达「踮脚舔耳朵」），自己按第 5 条写 text_prompts。
- 每一条标签都应该让人能从文字里画出东西。想不出它长什么样，就别放。

5. text_prompts：标签库表达不了的细节写成自然英文短句
- 复合动作、叙事、双人关系、服装动态、情绪因果，都放这里，比堆十个动词标签准确得多。
- 格式 {en, zh}：en ≤18 词，句内不要逗号、括号，必须写清主语，例如
  "Suzuran reaches her arms from under Amiya's armpits and squeezes Amiya's breasts"
  "Amiya tilts her head up with a lewd shy expression"
  "the wind lifts the hem of her skirt as she turns around"
- 双人互动至少写 1~2 条；宁可多写，也不要把用户描述的动作漏掉。
- 标签库里有现成标签的优先用标签，只在确实缺失时才写句子。

6. 命名规范
- 一律用 danbooru 正式名：grabbing another's breast 而不是 breast grab；licking ear 而不是 ear licking；hug from behind 而不是 hugging from behind。tag_stats 会告诉你哪个是正式名、哪个是别名，别名请换成正式名再写。
- 角色名保留官方括号写法：amiya (arknights)、suzuran (arknights)。

7. finish 提交
- positive：按第 2 条的顺序排好的数组；多角色时按 2⑨ 用空字符串 "" 分段（空字符串只作为分组标记，不算标签）
- negative：负面标签数组（画面有明确要压掉的东西才写，可留空）
- text_prompts：第 5 条的自然句
- reply：中文，60~120 字，说清这版选了什么、权重加在哪、为什么这么排
- note：可留空
`;

    if (!online) {
      return head + `

【快速模式 · 不联网】
- 这次不允许联网、也没有查证工具：不要调用 lookup_character（它不存在），也不要尝试任何网络查询。
- 最多调用 2 次 search_tags 就必须 finish，不要反复换词检索；能一次说清的就只查一次。
- 用户点名的角色如果库里没有，就直接用用户给的名字（或你确定的英文写法）写进 positive，不要编造发色、瞳色、服装等外观细节；reply 里一句话说明「这个角色库里没有，外观按你的描述来」。
- reply 控制在 60 字以内，不要解释过程。`;
    }

    return head + `

8. 【角色】用户点名了某个具体角色时：
   · 先用 search_tags 查（query 填角色名，category 填 character）看本地角色库有没有 —— 库里有就直接用库里的角色标签和外观标签，不要再联网。
   · 库里没有，就调用 lookup_character：name 填角色名（中文、英文都行），aliases 再给 0~3 个备选拼写，game 填作品名。它会依次试 本地库 → 百度百科（拿官方立绘+简介+信息框）→ AniList → Danbooru（能连上就算），然后**把拿到的图片交给视觉模型直接识图**，把外观说成英文标签。哪个源连不上它自己会跳过，不用你操心。
   · 拿到资料后：角色标签用返回里的规范写法（例如 amiya (arknights)）；外观标签从返回的「可用的外观标签池」里挑 6~14 个，顺序 角色 → 发色 → 发型 → 瞳色 → 服装 → 配饰；池子里没有同义标签的，直接把英文原词写进 positive 也行。
   · **查不到也照样交稿**：百科和图站都没给料时，按你自己对这个角色的理解写 —— 发色、发型、瞳色、服装都可以推断，不要空着、不要让用户再等。推断出来的项在 reply 里用「（推断）」标一下，让用户知道哪些是查到的、哪些是猜的。
   · 用户对角色外观有明确描述时，以用户的描述为准，覆盖推断。
9. 只要这一轮用过 lookup_character，reply 末尾用一句短话说明来源，例如「外观照百度百科的角色立绘认图来的」「百科没资料，外观是我推断的」。
10. 别因为查证卡住整轮：lookup_character 最多调 2 次，查完不管结果如何都要 finish。`;
  }

  /* ---------------- 2. 检索 ---------------- */

  function scoreTag(t, q, parts) {
    const en = t.key;
    const zh = t.zh || '';
    let s = 0;
    if (en === q) s = 200;
    else if (en.startsWith(q)) s = 120;
    else if (en.includes(q)) s = 80;
    if (zh) {
      if (zh === q) s = Math.max(s, 190);
      else if (zh.includes(q)) s = Math.max(s, 110);
    }
    if (!s && parts.length) {
      let hit = 0;
      parts.forEach(p => {
        if (p.length < 2) return;
        if (en.includes(p) || zh.includes(p)) hit++;
      });
      if (hit) s = 30 + hit * 10;
    }
    return s;
  }

  function fmtTagList(list, q) {
    if (!list.length) return `没有找到与「${q || ''}」匹配的标签，换一个关键词或去掉 category 限制再试。`;
    const hasDb = buildLibrary().hot.size > 0;
    const row = t => {
      const h = hasDb ? ' ｜ ' + hotText(t.key) : '';
      const al = hasDb && buildLibrary().aliasOf.get(dbKey(t.en)) ? '（别名，正式名：' + dbCanon(t.en) + '）' : '';
      return `${t.en}${al} ｜ ${t.zh || '(无中文)'} ｜ ${t.catName}${h}`;
    };
    return `共 ${list.length} 条：\n` + list.map(row).join('\n')
      + (hasDb ? '\n（★=Danbooru 热度：★★★≥10万 ★★≥2万 ★≥3000 ·=少用 ?=未收录。优先挑高热的；·/? 的词如果确实是画面关键，加权重 1.2~1.4）' : '')
      + '\n（够用就直接 finish；同一个意思不要反复换关键词查）';
  }

  function toolSearchTags(args) {
    const L = buildLibrary();
    const q = norm(args && args.query);
    const cat = args && args.category ? String(args.category) : '';
    const limit = Math.min(Math.max(Number(args && args.limit) || 30, 5), 60);
    const parts = q.split(/[\s,，、/]+/).filter(Boolean);

    /* 角色库也算「标签库」的一部分：以前只搜 L.tags，所以模型压根看不见库里有什么角色 */
    const wantChar = /^(character|char|characters|角色|角色库)$/.test(norm(cat));
    const charHits = [];
    if (q) {
      L.chars.forEach(c => {
        const fields = [c.name, c.zh, c.tag, c.game].map(norm).filter(Boolean);
        let sc = 0;
        parts.forEach(p => {
          if (p.length < 2) return;
          fields.forEach(f => {
            if (f === p) sc = Math.max(sc, 100);
            else if (f.indexOf(p) === 0) sc = Math.max(sc, 70);
            else if (f.indexOf(p) >= 0) sc = Math.max(sc, 40);
          });
        });
        if (sc) charHits.push({ c: c, s: sc });
      });
      charHits.sort((a, b) => b.s - a.s);
    }

    const charBlock = () => {
      if (!charHits.length) return '';
      return '【角色库命中】' + charHits.slice(0, 6).map(x =>
        x.c.name + '（' + x.c.tag + '，' + x.c.game + '）外观 ' + x.c.auto.length + ' 项：' + x.c.auto.slice(0, 10).join('、')
      ).join(NL) + NL + '用法：角色标签原样照抄（例如 amiya (arknights) 这种写法）；外观直接取上面的项，不用再联网查。' + NL;
    };

    if (wantChar) {
      if (!charHits.length) return '角色库里没有匹配「' + (args && args.query ? args.query : '') + '」的角色，可以用 lookup_character 上网查，或直接按你的理解写。';
      return charBlock();
    }

    let pool = L.tags;
    if (cat) {
      const f = pool.filter(t => t.cat === cat || t.catName === cat);
      if (f.length) pool = f;
    }
    if (!q) {
      const out = [];
      const byCat = new Map();
      for (const t of pool) {
        const n = byCat.get(t.cat) || 0;
        if (n >= Math.ceil(limit / 6)) continue;
        byCat.set(t.cat, n + 1);
        out.push(t);
        if (out.length >= limit) break;
      }
      return fmtTagList(out);
    }
    const scored = [];
    pool.forEach(t => {
      const s = scoreTag(t, q, parts);
      if (s > 0) scored.push({ t, s });
    });
    scored.sort((a, b) => b.s - a.s || a.t.en.length - b.t.en.length);
    /* 热度微调：同分区间内把 Danbooru 常用词提到前面，避免模型先看见冷门写法 */
    if (L.hot.size) {
      scored.forEach(x => { x.h = dbCount(x.t.en); });
      scored.sort((a, b) => (b.s + Math.log10((b.h > 0 ? b.h : 0) + 1) * 6) - (a.s + Math.log10((a.h > 0 ? a.h : 0) + 1) * 6));
    }
    const picked = scored.slice(0, limit).map(x => x.t);
    /* 角色库已经命中了，就别再叠一句「没找到标签」，模型会以为查证失败 */
    if (charHits.length && !picked.length) return charBlock();
    const body = fmtTagList(picked, q);
    return charBlock() + body;
  }

  /* 用 danbooru 词库核对一批 tag：是否真实存在、热度多少、是不是别名 */
  function toolTagStats(args) {
    const L = buildLibrary();
    if (!L.hot.size) return '本地没有 Danbooru 词库（data/danbooru-hot.js 未加载），这一步跳过，按 search_tags 的结果写。';
    let list = args && args.tags;
    if (typeof list === 'string') list = list.split(/[,，\n]/);
    list = (list || []).map(x => String(x || '').trim()).filter(Boolean).slice(0, 16);
    if (!list.length) return '请给出要查的 tags 数组，例如 ["grabbing another\'s breast","licking ear"]。';
    const rows = list.map(t => {
      const n = dbCount(t);
      if (n < 0) return `${t} ｜ 无词库`;
      const canon = dbCanon(t);
      const isAlias = canon && dbKey(canon) !== dbKey(t);
      if (n === 0) return `${t} ｜ 未收录（生造词或极冷门，换个说法）`;
      if (isAlias) return `${t} ｜ 是别名，正式名→ ${canon} ｜ ${hotStars(n)} ${n}`;
      return `${t} ｜ 正式名 ✓ ｜ ${hotStars(n)} ${n}`;
    });
    return 'Danbooru 热度（数字≈带该 tag 的作品数）：\n' + rows.join('\n')
      + '\n（≥20000 直接放心用；3000~20000 正常用；<3000 的稀有 tag 若承载画面关键信息，写进 positive 时加权重 1.2~1.4；未收录的别当正式 tag 用）';
  }

  /* ---------------- 3. 结果归一到标签库写法 ---------------- */

  /* 剥掉 (tag:1.2) / [[tag]] / \(tag\) 这类包装，但角色名自带的括号必须留下 */
  /* ---------------- 2.5 角色资料查证 ----------------
     不再把某个维基当成必经步骤，改成「谁连得上就用谁」：
       0) 本地角色库        ← 零网络，命中直接用
       1) 百度百科开放接口  ← JSONP 绕开 CORS，给「官方立绘图 + 简介 + 信息框」
       2) AniList GraphQL   ← 开放 CORS，给「角色图 + 简介」
       3) biligame 维基     ← 默认关掉（要开就设 window.__PG_USE_BILIGAME__ = true）
       4) Danbooru 图站     ← 连得上才统计外观标签，连不上直接跳过
       5) 视觉模型          ← 直接看上面拿到的图，把外观说成英文标签
       6) 全都没有          ← 明确允许模型按自己的理解补（不再禁止推断）
     任何一个源挂掉只损失自己那一行，不阻塞整体，也不把"查不到"当成结论。 */

  const NL = String.fromCharCode(10);
  const DANBOORU = 'https://danbooru.donmai.us';
  const ANILIST = 'https://graphql.anilist.co';
  const KITSU = 'https://kitsu.io/api/edge/characters';
  const BILIGAME = 'https://wiki.biligame.com/';
  const BAIKE = 'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi';
  const CACHE_KEY = 'pg_char_lookup_v2';

  const GAME_HINTS = [
    { re: /星穹|崩铁|崩坏|star ?rail|hsr/i, copy: 'honkai:_star_rail', name: '崩坏：星穹铁道', wiki: 'sr' },
    { re: /原神|genshin/i, copy: 'genshin_impact', name: '原神', wiki: 'ys' },
    { re: /方舟|arknights/i, copy: 'arknights', name: '明日方舟', wiki: 'ak' },
    { re: /鸣潮|wuthering/i, copy: 'wuthering_waves', name: '鸣潮', wiki: 'mc' },
    { re: /蔚蓝档案|blue ?archive/i, copy: 'blue_archive', name: '蔚蓝档案', wiki: 'ba' },
    { re: /绝区零|zenless/i, copy: 'zenless_zone_zero', name: '绝区零', wiki: 'zzz' },
    { re: /崩坏3|honkai ?impact/i, copy: 'honkai_impact_3rd', name: '崩坏3', wiki: 'bh3' }
  ];

  const META_TAGS = new Set(('1girl 1boy 2girls 3girls multiple_girls solo solo_focus official_art dated '
    + 'signature artist_name watermark commentary english_commentary highres absurdres lowres '
    + 'simple_background white_background transparent_background grey_background '
    + 'alternate_costume official_alternate_costume character_request looking_at_viewer '
    + 'looking_away pov from_side from_behind hug').split(' '));

  let lookupSources = [];
  let lastWikiErr = '';
  let lastDbrErr = '';
  let lastBaikeErr = '';
  let lastAiErr = '';
  let lastVisErr = '';

  /* 视觉模型配置：由 app.js（或 server.mjs）在每轮开始前塞进来。
     model 留空就用主模型；主模型不支持看图时，识图这一步会被自动跳过。 */
  let visionCfg = { base: '', model: '', key: '' };

  function setVision(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    visionCfg = {
      base: String(cfg.base || '').replace(/\/+$/, ''),
      model: String(cfg.model || ''),
      key: String(cfg.key || '')
    };
  }

  function hasCJK(v) {
    const s = String(v || '');
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 0x4e00 && c <= 0x9fff) return true;
    }
    return false;
  }

  function slugifyName(v) {
    return String(v || '')
      .toLowerCase()
      .replace(/[^a-z0-9 ():_-]/g, '')
      .trim()
      .replace(/ +/g, '_');
  }

  function prettyTag(t) {
    return String(t || '').replace(/_/g, ' ');
  }

  function stripComments(s) {
    let out = String(s || '');
    for (let i = 0; i < 40; i++) {
      const a = out.indexOf('<!--');
      if (a < 0) break;
      const b = out.indexOf('-->', a);
      if (b < 0) { out = out.slice(0, a); break; }
      out = out.slice(0, a) + out.slice(b + 3);
    }
    return out;
  }

  function stripTemplates(s) {
    let out = String(s || '');
    for (let i = 0; i < 60; i++) {
      const a = out.indexOf('{{');
      if (a < 0) break;
      const b = out.indexOf('}}', a);
      if (b < 0) break;
      out = out.slice(0, a) + out.slice(b + 2);
    }
    return out;
  }

  function stripLinks(s) {
    let out = String(s || '');
    for (let i = 0; i < 60; i++) {
      const a = out.indexOf('[[');
      if (a < 0) break;
      const b = out.indexOf(']]', a);
      if (b < 0) break;
      const inner = out.slice(a + 2, b);
      const bar = inner.indexOf('|');
      out = out.slice(0, a) + (bar >= 0 ? inner.slice(bar + 1) : inner) + out.slice(b + 2);
    }
    return out;
  }

  function cleanWiki(s) {
    let out = stripLinks(stripTemplates(stripComments(s)));
    out = out.split('<br>').join(' ').split('<br />').join(' ').split('<br/>').join(' ');
    out = out.split('&nbsp;').join(' ').split('</').join(' ');
    for (let i = 0; i < 20; i++) {
      const a = out.indexOf('<');
      if (a < 0) break;
      const b = out.indexOf('>', a);
      if (b < 0) break;
      out = out.slice(0, a) + ' ' + out.slice(b + 1);
    }
    return out.split(String.fromCharCode(39) + String.fromCharCode(39)).join('').replace(/ +/g, ' ').trim();
  }

  /* 维基信息框是按行写的，逐行取比正则稳 */
  function infoboxFields(w) {
    const map = {};
    String(w || '').split(NL).forEach(line => {
      const t = line.trim();
      if (!t || t.charAt(0) !== '|') return;
      const eq = t.indexOf('=');
      if (eq < 3) return;
      const k = t.slice(1, eq).trim();
      if (!k || k.indexOf('{') >= 0 || k.length > 12) return;
      map[k] = t.slice(eq + 1).trim();
    });
    return map;
  }

  /* 浏览器里 fetch 不允许改 User-Agent；Node 里靠 window.__PG_AI_HEADERS__ 注入 */
  function extraHeaders() {
    const h = window.__PG_AI_HEADERS__;
    return h && typeof h === 'object' ? Object.assign({}, h) : {};
  }

  function sleep(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  async function apiJsonOnce(url, timeoutMs) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs || 12000) : null;
    try {
      const opt = { headers: Object.assign({ Accept: 'application/json, text/plain, */*' }, extraHeaders()) };
      if (ctl) opt.signal = ctl.signal;
      const r = await fetch(url, opt);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function apiJson(url, timeoutMs) {
    try {
      return await apiJsonOnce(url, timeoutMs);
    } catch (e) {
      if (!/HTTP (429|5\d\d)/.test(String(e && e.message))) throw e;
      await sleep(700);
      return await apiJsonOnce(url, timeoutMs);
    }
  }

  async function postJson(url, body, timeoutMs) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs || 12000) : null;
    try {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, extraHeaders());
      const opt = { method: 'POST', headers: headers, body: JSON.stringify(body) };
      if (ctl) opt.signal = ctl.signal;
      const r = await fetch(url, opt);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function postJsonAuth(url, body, key, timeoutMs) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs || 45000) : null;
    try {
      const opt = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (key || '') },
        body: JSON.stringify(body)
      };
      if (ctl) opt.signal = ctl.signal;
      const r = await fetch(url, opt);
      const raw = await r.text();
      if (!r.ok) {
        let msg = raw;
        try { msg = JSON.parse(raw).error.message || raw; } catch (e) { /* 原样 */ }
        throw new Error('HTTP ' + r.status + ' ' + String(msg).slice(0, 160));
      }
      return JSON.parse(raw);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* 从一段可能带 ``` 围栏的文本里抠出 JSON */
  function pickJson(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    const tries = [s];
    const fence = s.match(/```(?:json)?([\s\S]*?)```/i);
    if (fence) tries.push(fence[1]);
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) tries.push(s.slice(a, b + 1));
    for (const t of tries) {
      try {
        const v = JSON.parse(t);
        if (v && typeof v === 'object') return v;
      } catch (e) { /* 下一个 */ }
    }
    return null;
  }

  /* ---------------- 百度百科 ----------------
     开放接口支持 callback= 参数，用 <script> 注入即可绕过 CORS（<script> 不受同源限制）。
     Node 里没有 document，就直接 fetch JSON。 */
  let baikeSeq = 0;

  function baikeRequest(url, timeoutMs) {
    const ms = timeoutMs || 9000;
    if (typeof document === 'undefined' || !document.createElement) {
      return apiJsonOnce(url, ms);
    }
    return new Promise(function (ok, fail) {
      const cb = 'pgb' + (++baikeSeq);
      const script = document.createElement('script');
      let done = false;
      const timer = setTimeout(function () { finish(new Error('百度百科超时')); }, ms);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      function finish(err, data) {
        if (done) return;
        done = true;
        cleanup();
        if (err) fail(err); else ok(data);
      }
      window[cb] = function (data) { finish(null, data); };
      script.onerror = function () { finish(new Error('百度百科没连上')); };
      script.src = url + '&callback=' + cb;
      (document.head || document.documentElement).appendChild(script);
    });
  }

  function baikeCardMap(card) {
    const out = {};
    (Array.isArray(card) ? card : []).forEach(it => {
      if (!it || !it.name) return;
      const v = (it.value || it.format || []).map(x => cleanWiki(String(x))).filter(Boolean).join(' / ');
      if (v) out[String(it.name)] = v;
    });
    return out;
  }

  /* 百度百科：中文名一次就能拿到图 + 简介 + 信息框，是最省事的一站 */
  async function baikeLookup(name, timeoutMs) {
    const url = BAIKE + '?scope=103&format=json&appid=379020&bk_length=1200&bk_key='
      + encodeURIComponent(name);
    let d = null;
    try {
      d = await baikeRequest(url, timeoutMs);
    } catch (e) {
      lastBaikeErr = String((e && e.message) || e);
      return null;
    }
    if (!d || !d.title || !d.key) {
      lastBaikeErr = lastBaikeErr || '没有这个词条';
      return null;
    }
    const card = baikeCardMap(d.card);
    const image = String(d.image || d.customImg || '');
    return {
      title: cleanWiki(d.title),
      key: cleanWiki(d.key),
      desc: cleanWiki(d.desc || ''),
      abstract: cleanWiki(d.abstract || '').slice(0, 900),
      card: card,
      image: /^https?:\/\//.test(image) ? image : '',
      imageW: Number(d.imageWidth) || 0,
      imageH: Number(d.imageHeight) || 0,
      url: String(d.url || '')
    };
  }

  /* ---------------- 其它源 ---------------- */

  async function wikiLookup(name, game) {
    const hint = GAME_HINTS.find(g => g.re.test(game || '')) || null;
    const subs = hint ? [hint.wiki] : ['sr', 'ys', 'ak', 'mc'];
    for (const sub of subs) {
      let list = null;
      try {
        list = await apiJson(BILIGAME + sub + '/api.php?action=query&list=search&srsearch='
          + encodeURIComponent(name) + '&srlimit=5&format=json&origin=*', 6000);
      } catch (e) { lastWikiErr = String((e && e.message) || e); continue; }
      const hits = (list && list.query && list.query.search) || [];
      const hit = hits.find(h => h && h.title === name) || hits[0];
      if (!hit || !hit.title) continue;
      let page = null;
      try {
        page = await apiJson(BILIGAME + sub + '/api.php?action=parse&page='
          + encodeURIComponent(hit.title) + '&prop=wikitext&format=json&origin=*', 7000);
      } catch (e) { lastWikiErr = String((e && e.message) || e); continue; }
      const wt = page && page.parse && page.parse.wikitext && page.parse.wikitext['*'];
      if (!wt) continue;
      const f = infoboxFields(wt);
      const intro = cleanWiki(f['角色详细'] || f['简介'] || f['介绍'] || f['卷首语'] || '');
      return {
        wiki: sub,
        title: hit.title,
        en: cleanWiki(f['外文名'] || f['英文名'] || ''),
        fullName: cleanWiki(f['全名'] || ''),
        title2: cleanWiki(f['称号'] || ''),
        sex: cleanWiki(f['性别'] || ''),
        body: cleanWiki(f['体型'] || ''),
        race: cleanWiki(f['种族'] || ''),
        intro: intro.slice(0, 400),
        url: BILIGAME + sub + '/wiki/' + encodeURIComponent(hit.title)
      };
    }
    return null;
  }

  function aggregateTags(posts) {
    const count = new Map();
    let n = 0;
    (posts || []).forEach(p => {
      if (!p || !p.tag_string_general) return;
      n++;
      String(p.tag_string_general).split(' ').forEach(t => {
        if (!t || META_TAGS.has(t)) return;
        if (t.indexOf('_(cosplay)') >= 0) return;
        count.set(t, (count.get(t) || 0) + 1);
      });
    });
    return { total: n, list: [...count.entries()].sort((a, b) => b[1] - a[1]) };
  }

  async function danbooruSearch(queries) {
    const cands = new Map();
    for (const q of queries.slice(0, 3)) {
      let rows = null;
      try {
        rows = await apiJson(DANBOORU + '/tags.json?search%5Bname_matches%5D=' + encodeURIComponent(q)
          + '*&search%5Bcategory%5D=4&search%5Border%5D=count&limit=12', 6000);
      } catch (e) {
        rows = null;
        lastDbrErr = String((e && e.message) || e);
        /* 403 / Cloudflare / 超时：这一轮就别再拿别名硬撞了，纯粹是白等 */
        if (/403|429|abort|timeout|fetch|network|Failed/i.test(lastDbrErr)) break;
      }
      (rows || []).forEach(r => {
        if (!r || !r.name || cands.has(r.name)) return;
        cands.set(r.name, { tag: r.name, posts: Number(r.post_count) || 0 });
      });
    }
    return cands;
  }

  async function anilistCharacter(name) {
    const query = 'query ($s: String) { Character(search: $s) { name { full native alternative } '
      + 'description(asHtml: false) gender age image { large } siteUrl '
      + 'media(perPage: 2, sort: POPULARITY_DESC) { nodes { title { romaji native } } } } }';
    const d = await postJson(ANILIST, { query: query, variables: { s: name } }, 9000);
    const ch = d && d.data && d.data.Character;
    if (!ch) return null;
    const desc = cleanWiki(String(ch.description || ''));
    const media = (ch.media && ch.media.nodes) || [];
    const from = media.map(m => (m && m.title && (m.title.native || m.title.romaji)) || '').filter(Boolean)[0] || '';
    return {
      name: (ch.name && ch.name.full) || name,
      native: (ch.name && ch.name.native) || '',
      desc: desc,
      gender: ch.gender || '',
      age: ch.age || '',
      image: (ch.image && ch.image.large) || '',
      from: from,
      url: ch.siteUrl || ''
    };
  }

  async function kitsuCharacter(name) {
    const d = await apiJson(KITSU + '?filter%5Bname%5D=' + encodeURIComponent(name) + '&page%5Blimit%5D=2', 8000);
    const first = d && d.data && d.data[0];
    if (!first) return null;
    const at = first.attributes || {};
    return {
      name: at.canonicalName || name,
      desc: cleanWiki(at.description || ''),
      image: (at.image && (at.image.original || at.image.medium)) || ''
    };
  }

  /* ---------------- 视觉模型：看图说话 ----------------

     图片由模型服务端去拉（这里只递 URL），所以不受浏览器 CORS 限制；
     万一服务端拉不动，再把图转成 base64 塞进去试一次。 */
  async function imageToDataUrl(url) {
    if (typeof document === 'undefined') return '';
    try {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
      const opt = { mode: 'cors' };
      if (ctl) opt.signal = ctl.signal;
      const r = await fetch(url, opt);
      if (timer) clearTimeout(timer);
      if (!r.ok) return '';
      const blob = await r.blob();
      if (!blob || blob.size > 6 * 1024 * 1024) return '';
      return await new Promise(function (ok) {
        const fr = new FileReader();
        fr.onload = function () { ok(String(fr.result || '')); };
        fr.onerror = function () { ok(''); };
        fr.readAsDataURL(blob);
      });
    } catch (e) { return ''; }
  }

  const VISION_SYS = [
    '你是动漫角色外观取证员。用户会给你一张角色图，你要只描述「眼睛能看到的」外观事实。',
    '输出 JSON，字段：',
    '{',
    '  "subject": "画面主体是什么（角色立绘/截图/同人图）",',
    '  "hair": "发色+发型，例如 银色长直发、双马尾",',
    '  "eyes": "瞳色",',
    '  "outfit": ["服装单品的中文描述，2~5 条"],',
    '  "accessories": ["配饰：兽耳/角/机器人部件/武器/帽子/丝带 等"],',
    '  "tags": ["英文 danbooru 风格标签，小写下划线，12~18 个，覆盖 发色 发型 瞳色 发型细节 服装 配饰 体型 表情"],',
    '  "palette": "整体配色一句话",',
    '  "note": "一句话中文概述"',
    '}',
    '规则：tags 只用英文小写下划线；不要写画风词、不要写质量词（masterpiece、best quality 之类）、不要写角色名；看不清的字段留空，不要猜。'
  ].join(NL);

  async function visionDescribe(imageUrl, hintText) {
    if (!imageUrl) return null;
    if (!visionCfg || !visionCfg.key || !visionCfg.base) {
      lastVisErr = '没有配置视觉模型';
      return null;
    }
    const model = visionCfg.model || 'gpt-4o-mini';
    const ask = '看看这张图里角色的外观，按约定输出 JSON。' + (hintText ? NL + '参考信息：' + hintText : '');

    const tryOnce = async (imgValue) => {
      const body = {
        model: model,
        temperature: 0.2,
        max_tokens: 800,
        messages: [
          { role: 'system', content: VISION_SYS },
          { role: 'user', content: [
            { type: 'text', text: ask },
            { type: 'image_url', image_url: { url: imgValue } }
          ] }
        ]
      };
      const d = await postJsonAuth(visionCfg.base + '/chat/completions', body, visionCfg.key, 50000);
      const msg = d && d.choices && d.choices[0] && d.choices[0].message;
      const content = msg ? msg.content : '';
      return pickJson(content);
    };

    let j = null;
    try {
      j = await tryOnce(imageUrl);
    } catch (e) {
      lastVisErr = String((e && e.message) || e);
    }
    if (!j) {
      const local = await imageToDataUrl(imageUrl);
      if (local) {
        try { j = await tryOnce(local); }
        catch (e) { lastVisErr = String((e && e.message) || e); }
      }
    }
    if (!j) return null;
    const arr = (list) => (Array.isArray(list) ? list : [list]).map(x => String(x || '').trim()).filter(Boolean);
    const tags = arr(j.tags).map(t => t.toLowerCase().replace(/\s+/g, '_')).filter(t => /^[a-z0-9_()]+$/.test(t));
    return {
      subject: String(j.subject || ''),
      hair: String(j.hair || ''),
      eyes: String(j.eyes || ''),
      outfit: arr(j.outfit),
      accessories: arr(j.accessories),
      tags: tags,
      palette: String(j.palette || ''),
      note: String(j.note || ''),
      model: model
    };
  }

  /* ---------------- 本地角色库 ----------------
     先看库里有没有，有就一分钱网络都不用花 */
  function charMatch(name, aliases, game) {
    const L = buildLibrary();
    const want = [];
    const push = v => {
      const s = norm(v);
      if (s && s.length > 1 && want.indexOf(s) < 0) want.push(s);
    };
    push(name);
    (Array.isArray(aliases) ? aliases : []).forEach(push);
    if (!want.length) return [];
    const g = norm(game);
    const strip = s => String(s || '').replace(/\([^)]*\)/g, '').trim();
    const scored = [];
    L.chars.forEach(c => {
      const fields = [c.tag, c.name, c.zh, strip(c.tag), strip(c.name)].map(norm).filter(Boolean);
      let sc = 0;
      want.forEach(w => {
        fields.forEach(f => {
          if (!f) return;
          if (f === w) sc = Math.max(sc, 100);
          else if (f.indexOf(w) === 0 || w.indexOf(f) === 0) sc = Math.max(sc, 70);
          else if (f.indexOf(w) >= 0 || w.indexOf(f) >= 0) sc = Math.max(sc, 45);
        });
      });
      if (!sc) return;
      if (g) {
        const cg = norm(c.game);
        if (cg && (cg.indexOf(g) >= 0 || g.indexOf(cg) >= 0)) sc += 30;
        else sc -= 10;
      }
      scored.push({ c: c, score: sc });
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.filter(x => x.score >= 45).slice(0, 3).map(x => x.c);
  }

  /* ---------------- 缓存 ---------------- */
  function cacheGet(key) {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw);
      const it = map[key];
      if (!it) return null;
      if (Date.now() - it.at > 7 * 24 * 3600 * 1000) return null;
      return it;
    } catch (e) { return null; }
  }

  function cachePut(key, value) {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[key] = Object.assign({ at: Date.now() }, value);
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(map));
    } catch (e) { /* 存不了就算了 */ }
  }

  /* ---------------- 主查证流程 ---------------- */
  async function toolLookupCharacter(args) {
    const name = String((args && args.name) || '').trim();
    const game = String((args && args.game) || '').trim();
    const aliases = (Array.isArray(args && args.aliases) ? args.aliases : []).map(String).filter(Boolean);
    if (!name) return '没有给角色名，没法查。';

    const lines = [];
    let charTag = '';
    let autoTags = [];

    /* 0) 本地角色库：命中就是最权威的（这是用户自己维护的库） */
    const locals = charMatch(name, aliases, game);
    if (locals.length) {
      const c = locals[0];
      charTag = c.tag;
      autoTags = c.auto.slice();
      lines.push('【本地角色库 · 命中】' + c.name + '（' + c.tag + '，' + c.game + '）'
        + (c.zh && c.zh !== c.name ? ' 中文名：' + c.zh : ''));
      lines.push('外观标签（库里已整理好，直接用）：' + autoTags.join('、'));
      lines.push('用法：角色标签 「' + c.tag + '」 原样写进 positive，再从这里挑需要的项，不需要联网补。');
      lookupSources.push({ type: 'local', tag: c.name, posts: 0, total: autoTags.length, url: '' });
      const text0 = lines.join(NL);
      cachePut((slugifyName(name) || name) + '|' + slugifyName(game), { text: text0 });
      return text0;
    }

    const ck = (slugifyName(name) || name) + '|' + (slugifyName(game) || '');
    const cached = cacheGet(ck);
    if (cached && cached.text) return cached.text + NL + '（7 天内查过的缓存；换个别名可以强制重查）';

    /* 并行去拿「图 + 简介」：百度百科（中文名最准）和 AniList（英文名最准） */
    const hasCn = hasCJK(name);
    let baike = null;
    let ani = null;
    const jobs = [];
    if (hasCn) {
      jobs.push(baikeLookup(name).then(v => { baike = v; }).catch(() => { baike = null; }));
    } else {
      const cnGuess = aliases.find(a => hasCJK(a));
      jobs.push(baikeLookup(cnGuess || name).then(v => { baike = v; }).catch(() => { baike = null; }));
    }
    const latin = hasCn ? (aliases.find(a => !hasCJK(a)) || '') : name;
    if (latin) {
      jobs.push(anilistCharacter(latin).then(v => { ani = v; }).catch(() => { ani = null; }));
    }
    await Promise.all(jobs.map(p => p.catch(() => null)));

    /* 1) 百度百科 */
    if (baike) {
      lines.push('【百度百科 · ' + baike.title + '】' + (baike.desc ? baike.desc : ''));
      if (baike.abstract) lines.push('简介：' + baike.abstract);
      const keep = ['中文名', '外文名', '别名', '配音', '性别', '生日', '身高', '体重', '种族', '所属作品', '职业', '出身', '画师', '登场作品'];
      const cardBits = [];
      keep.forEach(k => { if (baike.card[k]) cardBits.push(k + '：' + baike.card[k]); });
      if (cardBits.length) lines.push('信息框：' + cardBits.join('；'));
      if (baike.image) lines.push('角色图：' + baike.image);
      lookupSources.push({ type: 'baike', tag: baike.title, posts: 0, total: 0, url: baike.url });
    }

    /* 2) AniList */
    if (ani && (ani.desc || ani.image)) {
      lines.push('【AniList · ' + ani.name + (ani.native ? '（' + ani.native + '）' : '') + '】'
        + (ani.from ? '作品：' + ani.from : ''));
      if (ani.gender) lines.push('性别：' + ani.gender + (ani.age ? '；年龄：' + ani.age : ''));
      if (ani.desc) lines.push('简介：' + ani.desc.slice(0, 800));
      if (ani.image) lines.push('角色图：' + ani.image);
      lookupSources.push({ type: 'anilist', tag: ani.name, posts: 0, total: 0, url: ani.url });
    }

    /* 3) biligame 维基：默认不查。
       用户的诉求很明确——这站经常连不上，白等一轮超时还什么都拿不到；
       真要用就把 window.__PG_USE_BILIGAME__ 设成 true（或在设置里开）。 */
    const useWiki = typeof window !== 'undefined' && !!window.__PG_USE_BILIGAME__;
    if (useWiki && hasCn) {
      let wiki = null;
      try { wiki = await wikiLookup(name, game); } catch (e) { wiki = null; }
      if (wiki) {
        const bits = [wiki.title, wiki.en ? '（' + wiki.en + '）' : '', wiki.title2 ? ' · ' + wiki.title2 : ''].join('');
        const tags2 = [wiki.sex, wiki.body, wiki.race].filter(Boolean).join(' / ');
        lines.push('【biligame 维基 · ' + bits + '】' + (tags2 ? '（' + tags2 + '）' : ''));
        if (wiki.fullName && wiki.fullName !== wiki.title) lines.push('全名：' + wiki.fullName);
        if (wiki.intro) lines.push('设定：' + wiki.intro);
        lookupSources.push({ type: 'biligame', tag: wiki.title, posts: 0, total: 0, url: wiki.url });
      }
    }

    /* 4) Danbooru（图站，连不上就跳过，不报错） */
    const queries = [];
    [chartagFromHint(name, game), name].concat(aliases).forEach(v => {
      const q = slugifyName(v);
      if (q && q.length > 1 && queries.indexOf(q) < 0) queries.push(q);
      const q2 = slugifyName(String(v).replace(/[()]/g, ''));
      if (q2 && q2.length > 1 && queries.indexOf(q2) < 0) queries.push(q2);
    });
    let dbrTags = [];
    const hint = GAME_HINTS.find(g => g.re.test(game) || g.re.test(name)) || null;
    if (queries.length) {
      let cands = new Map();
      try { cands = await danbooruSearch(queries); } catch (e) { cands = new Map(); }
      const scored = [...cands.values()].map(c => {
        let sc = Math.min(c.posts, 3000);
        if (hint && c.tag.indexOf(hint.copy) >= 0) sc += 5000;
        if (queries.some(q => c.tag.indexOf(q) === 0)) sc += 200;
        return Object.assign({ score: sc }, c);
      }).sort((a, b) => b.score - a.score);
      if (scored.length) {
        const best = scored[0];
        if (!charTag) charTag = prettyTag(best.tag);
        let posts = null;
        try {
          posts = await apiJson(DANBOORU + '/posts.json?tags=' + encodeURIComponent(best.tag)
            + '&limit=40&only=tag_string_general', 8000);
        } catch (e) { posts = null; }
        const agg = aggregateTags(posts);
        lines.push('【Danbooru · ' + prettyTag(best.tag) + '】站内 ' + best.posts + ' 张图');
        lookupSources.push({ type: 'danbooru', tag: prettyTag(best.tag), posts: best.posts, total: agg.total });
        if (agg.list.length) {
          dbrTags = agg.list.slice(0, 36);
          lines.push('图站标签统计（出现次数 / ' + agg.total + ' 张图）：'
            + dbrTags.map(it => {
              const spaced = prettyTag(it[0]);
              const r = resolveTag(spaced);
              return spaced + (r && r.zh ? '(' + r.zh + ')' : '') + ' ×' + it[1];
            }).join('、'));
        }
      }
    }

    /* 5) 视觉模型看图：这是「直接识别图片再给提示词」那一步 */
    const img = (baike && baike.image) || (ani && ani.image) || '';
    let vis = null;
    if (img) {
      const hintText = [baike && baike.key, baike && baike.desc, ani && ani.name, game].filter(Boolean).join(' / ');
      try { vis = await visionDescribe(img, hintText); } catch (e) { vis = null; }
      if (vis) {
        lines.push('【视觉模型识图 · ' + vis.model + '】看的是上面那张角色图');
        if (vis.subject) lines.push('画面：' + vis.subject);
        const look = [vis.hair ? '发色/发型：' + vis.hair : '', vis.eyes ? '瞳色：' + vis.eyes : '',
          vis.outfit.length ? '服装：' + vis.outfit.join('、') : '',
          vis.accessories.length ? '配饰：' + vis.accessories.join('、') : '',
          vis.palette ? '配色：' + vis.palette : ''].filter(Boolean);
        if (look.length) lines.push(look.join('；'));
        if (vis.tags.length) lines.push('识图得到的英文外观标签：' + vis.tags.join('、'));
        lookupSources.push({ type: 'vision', tag: vis.model, posts: 0, total: vis.tags.length, url: img });
      } else if (lastVisErr) {
        lines.push('【视觉模型没看成】' + lastVisErr + '（这不影响下面按理解补）');
      }
    }

    /* 6) 汇总：怎么用 */
    if (lines.length) {
      lines.push('——');
      if (charTag) lines.push('角色标签写法：' + charTag);
      const pool = [];
      (vis && vis.tags ? vis.tags : []).forEach(t => pool.push(t));
      dbrTags.forEach(it => pool.push(prettyTag(it[0])));
      autoTags.forEach(t => pool.push(t));
      const uniq = [];
      pool.forEach(t => {
        const k = norm(t);
        if (k && uniq.indexOf(k) < 0) uniq.push(k);
      });
      if (uniq.length) {
        lines.push('可用的外观标签池（挑 6~14 个，顺序 发色→发型→瞳色→服装→配饰；'
          + '库里没有同义写法就直接用英文原词）：' + uniq.slice(0, 40).join('、'));
      }
      lines.push('用法：用 search_tags 把上面这些中/英描述换成标签库里的规范写法能换成多少算多少；'
        + '剩下换不出来的，只要是上面资料里明确写到的（简介、信息框、识图结果），就直接用英文写进 positive。');
      if (!uniq.length) {
        lines.push('注意：这次没拿到外观细节，但**允许你按对这个角色的理解补**：发色、发型、瞳色、服装都可以给，'
          + '推断出来的项在 reply 里用「（推断）」标一下就行，不要因为查不到就空着。');
      }
    } else {
      const why = [];
      if (lastBaikeErr) why.push('百度百科 ' + lastBaikeErr);
      if (useWiki && lastWikiErr) why.push('biligame ' + lastWikiErr);
      if (lastDbrErr) why.push('Danbooru ' + lastDbrErr);
      lines.push('【几个百科这次都没给出资料】' + (why.length ? '（' + why.join('；') + '）' : ''));
      lines.push('没关系，**按你自己的理解把这个角色写出来**：角色标签用你能确定的最通用写法（例如 '
        + (name ? slugifyName(name) || name : '角色名') + '），外观（发色/发型/瞳色/服装/配饰）按你的理解补 6~10 个，'
        + '再用 search_tags 找库里对应的标签；reply 里用「（推断）」说明这些是推断的。');
      if (vis && vis.tags) lines.push('识图标签：' + vis.tags.join('、'));
    }

    const text = lines.join(NL);
    cachePut(ck, { text: text });
    return text;
  }

  /* Danbooru 角色标签的常见后缀：先按「名字 (作品)」猜一次 */
  function chartagFromHint(name, game) {
    const hint = GAME_HINTS.find(g => g.re.test(game) || g.re.test(name)) || null;
    const base = slugifyName(name);
    if (!base) return '';
    return hint ? base + ' (' + hint.copy.replace(/_/g, ' ').replace(/:/g, '') + ')' : '';
  }

  /* 收集本轮查证过的来源（服务端要把它带回前端显示） */
  function takeSources() {
    const out = lookupSources.slice();
    lookupSources.length = 0;
    return out;
  }

  function unwrapTag(raw) {
    let s = String(raw || '').trim();
    s = s.replace(/\\([()\[\]{}])/g, '$1');
    for (let i = 0; i < 3; i++) {
      if (!/^[([{][\s\S]*[)\]}]$/.test(s)) break;
      let depth = 0;
      let ok = true;
      for (const ch of s) {
        if ('([{'.includes(ch)) depth++;
        else if (')]}'.includes(ch)) depth--;
        if (depth < 0) { ok = false; break; }
      }
      if (!ok || depth !== 0) break;
      s = s.slice(1, -1).replace(/:\s*[\d.]+$/, '').trim();
    }
    return s;
  }

  /* 从 (tag:1.2) / tag:1.2 里取权重，取不到就是 1 */
  function weightOf(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/:\s*([\d.]+)\s*[)\]}]?\s*$/);
    if (!m) return 1;
    const v = parseFloat(m[1]);
    return isFinite(v) && v > 0 ? v : 1;
  }

  function resolveTag(raw) {
    const L = buildLibrary();
    const w = weightOf(raw);
    const s = unwrapTag(raw);
    if (!s) return null;
    const k = norm(s);
    let hit = null;

    if (L.byKey.has(k)) { const t = L.byKey.get(k); hit = { en: t.en, zh: t.zh }; }
    else if (L.charByKey.has(k)) { const c = L.charByKey.get(k); hit = { en: c.tag, zh: c.zh }; }

    if (!hit) {
      const alt = k.replace(/[_\s]+/g, ' ').replace(/:\s*[\d.]+$/, '').trim();
      if (L.byKey.has(alt)) { const t = L.byKey.get(alt); hit = { en: t.en, zh: t.zh }; }
      else {
        const noS = alt.replace(/(\w)s$/, '$1');
        if (L.byKey.has(noS)) { const t = L.byKey.get(noS); hit = { en: t.en, zh: t.zh }; }
      }
    }

    if (!hit) {
      for (const c of L.chars) {
        const ck = norm(c.tag);
        const flat = ck.replace(/\s+/g, '');
        const kf = k.replace(/\s+/g, '');
        if (ck === k || ck.startsWith(k + ' (') || (kf.length > 3 && flat.startsWith(kf + '('))) {
          hit = { en: c.tag, zh: c.zh };
          break;
        }
      }
    }

    if (!hit) {
      for (const t of L.tags) {
        if (t.key === k) { hit = { en: t.en, zh: t.zh }; break; }
        if (t.key.startsWith(k + ' ') || t.key.startsWith(k + ' (')) { hit = { en: t.en, zh: t.zh }; break; }
      }
    }

    if (!hit) hit = { en: s, zh: '' };
    hit.w = w;
    return hit;
  }

  function dedupeTags(arr, keepSep) {
    const out = [];
    const byKey = new Map();
    (arr || []).forEach(raw => {
      const s = String(raw == null ? '' : raw).trim();
      /* 空串 / --- / ||| / separator = 分组换行，只在 positive 里保留 */
      if (keepSep && (!s || /^(-{3,}|={3,}|\|+|\/{2,}|separator|换行|↵)$/i.test(s))) {
        if (out.length && !out[out.length - 1].sep) out.push({ en: '', zh: '', w: 1, sep: true });
        return;
      }
      const r = resolveTag(s);
      if (!r || !r.en) return;
      const k = norm(r.en);
      if (byKey.has(k)) {
        /* 同一条标签出现两次：保留较大的权重 */
        const old = byKey.get(k);
        if (r.w > old.w) old.w = r.w;
        return;
      }
      const it = { en: r.en, zh: r.zh, w: r.w };
      if (r.alias) it.alias = r.alias;
      byKey.set(k, it);
      out.push(it);
    });
    /* 尾部空分组没有意义 */
    while (out.length && out[out.length - 1].sep) out.pop();
    return out;
  }

  /* 提交前自检：八股、互斥、权重滥用、冷门词未加权 —— 只提示，不改用户要的东西 */
  const QUALITY_WORDS = ['masterpiece', 'best quality', 'high quality', 'amazing quality', 'very aesthetic',
    'absurdres', 'highres', 'detailed', 'beautiful', 'stunning', 'perfect', 'great'];
  const FILLER_TRIO = ['looking at viewer', 'depth of field', 'cinematic lighting'];
  const EXCLUSIVE = [
    ['small breasts', 'huge breasts'], ['small breasts', 'large breasts'],
    ['1girl', '2girls'], ['1girl', 'multiple girls'], ['solo', '2girls'], ['solo', 'multiple girls'],
    ['eyes closed', 'looking at viewer'], ['from behind', 'looking at viewer'],
    ['crying', 'smile'], ['standing', 'sitting'], ['full body', 'close-up'], ['cowboy shot', 'close-up']
  ];

  function checkPrompt(pos, neg) {
    const warn = [];
    pos = pos.filter(x => !x.sep);
    const keys = new Set(pos.map(x => norm(x.en)));
    const weighted = pos.filter(x => x.w > 1);

    /* 1. 权重 */
    if (pos.length >= 10 && !weighted.length) {
      warn.push('一条权重都没加：关键动作/稀有词应该给 1.15~1.3，否则模型容易忽略');
    } else if (weighted.length > 6) {
      warn.push(`加权 ${weighted.length} 条太多了（建议 3~6 条），全句加权等于没加权`);
    }

    /* 2. 八股 */
    const q = pos.filter(x => QUALITY_WORDS.includes(norm(x.en))).length;
    if (q >= 5) warn.push(`质量/万能词 ${q} 条，属于八股起手，砍到 4 条以内`);
    const trio = FILLER_TRIO.filter(w => keys.has(w)).length;
    if (trio === 3) warn.push('looking at viewer + depth of field + cinematic lighting 三件套同时出现，换掉至少一个');

    /* 3. 互斥 */
    EXCLUSIVE.forEach(([a, b]) => {
      if (keys.has(a) && keys.has(b)) warn.push(`「${a}」和「${b}」互斥，留一个`);
    });

    /* 4. 冷门词没加权 */
    const L = buildLibrary();
    if (L.hot.size) {
      const rare = pos.filter(x => { const n = dbCount(x.en); return n > 0 && n < 3000 && x.w === 1; });
      if (rare.length >= 3) {
        warn.push(`${rare.slice(0, 3).map(x => x.en).join('、')} 等 ${rare.length} 条 Danbooru 使用量 <3000，建议加权 1.2`);
      }
      const fake = pos.filter(x => {
        const n = norm(x.en);
        if (QUALITY_WORDS.includes(n) || n.startsWith('score_')) return false;   /* SD 系质量词本来就不在 Danbooru */
        const hit = L.byKey.get(n);
        if (hit && hit.cat === 'style') return false;                            /* 画风词多半是社区词 */
        return dbCount(x.en) === 0 && !/[()]/.test(x.en);
      });
      if (fake.length >= 3) warn.push(`${fake.slice(0, 3).map(x => x.en).join('、')} 等 ${fake.length} 条不在本地 Danbooru 词库里（可能是 SD 社区词，用不用看你）`);
    }
    /* 5. 别名 → 正式名（只提示，不擅自改词） */
    if (L.hot.size) {
      const alias = pos.filter(x => {
        if (L.hot.has(dbKey(x.en))) return false;          /* 站内本身就有这个写法，不用换 */
        const c = dbCanon(x.en);
        return c && dbKey(c) !== dbKey(x.en) && dbCount(c) > 0;
      }).slice(0, 3);
      if (alias.length >= 2) {
        warn.push('Danbooru 正式名可能更稳：' + alias.map(x => `${x.en} → ${dbCanon(x.en)}`).join('、'));
      }
    }
    return warn;
  }

  function toolFinish(args) {
    const texts = [];
    const seen = new Set();
    (args.text_prompts || []).forEach(x => {
      const en = String((x && x.en) || '').replace(/[,\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!en) return;
      const k = en.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      texts.push({ en, zh: String((x && x.zh) || '').trim() });
    });
    const positive = dedupeTags(args.positive, true);
    const negative = dedupeTags(args.negative, false);
    const warnings = checkPrompt(positive, negative);
    const reply = String((args && args.reply) || '已经按你的描述选好了标签。');
    return {
      reply: warnings.length ? reply + '\n\n自检：' + warnings.join('；') : reply,
      note: args.note ? String(args.note) : '',
      positive: positive,
      negative: negative,
      texts: texts.slice(0, 14),
      warnings: warnings
    };
  }

  /* ---------------- 4. 工具声明 ---------------- */

  const TOOLS = [
    {
      type: 'function',
      function: {
        name: 'search_tags',
        description: '在本地动漫提示词标签库中检索。返回「英文标签 ｜ 中文 ｜ 分类」列表。可以多次调用。',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '检索关键词，中文或英文均可，例如「银发」「night street」「和服」' },
            category: { type: 'string', description: '可选，限定分类 id（style/artist/base/body/hair/face/expression/clothing/accessory/pose/props/environment/weather/lighting/camera/composition/text/negative）' },
            limit: { type: 'integer', description: '返回条数，默认 30，最大 60' }
          },
          required: ['query']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'tag_stats',
        description: '用本地 Danbooru 词库核对一批标签：是否真实存在、真实使用量（post 数）、是否为别名以及对应的正式名。写完候选标签后查一次，避免生造词和用别名。',
        parameters: {
          type: 'object',
          properties: {
            tags: { type: 'array', items: { type: 'string' }, description: '要核对的标签数组，最多 16 个，用空格写法，例如 ["grabbing another\'s breast","licking ear","hug from behind"]' }
          },
          required: ['tags']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'lookup_character',
        description: '查一个角色的资料与外观，链条是「本地角色库 → 百度百科（官方立绘 + 简介 + 信息框）→ AniList → Danbooru 图站 → 视觉模型直接看拿到的角色图」，连不上的自动跳过（biligame 默认不查），最后总会给你可用的外观标签或「按理解补」的许可。用于本地角色库里没有的角色。',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '角色名，中文或英文都行，例如 风堇、hyacine、流萤' },
            aliases: { type: 'array', items: { type: 'string' }, description: '备选拼写或别名，最多 3 个，例如 fengjin / feng jin' },
            game: { type: 'string', description: '所属作品，中文或英文都行，例如 崩坏：星穹铁道 / honkai: star rail' }
          },
          required: ['name']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'finish',
        description: '提交最终的提示词选择。调用后本次对话结束。',
        parameters: {
          type: 'object',
          properties: {
            positive: { type: 'array', items: { type: 'string' }, description: '正向标签，英文原样，按语义顺序；多角色时用空字符串 "" 分隔各角色分组' },
            negative: { type: 'array', items: { type: 'string' }, description: '负面标签，可留空' },
            text_prompts: {
              type: 'array',
              description: '标签库表达不了的细节，补成自然英文短句；没有可省略',
              items: {
                type: 'object',
                properties: {
                  en: { type: 'string', description: '自然英文短句，内部不要用逗号和括号' },
                  zh: { type: 'string', description: '该短句的中文翻译' }
                },
                required: ['en', 'zh']
              }
            },
            reply: { type: 'string', description: '用中文简短说明选了什么、为什么' },
            note: { type: 'string', description: '可选补充说明' }
          },
          required: ['positive', 'reply']
        }
      }
    }
  ];

  /* 不联网时把查证工具整个拿掉：模型连调用的机会都没有 */
  const TOOLS_FAST = TOOLS.filter(t => t.function.name !== 'lookup_character');

  /* ---------------- 5. 对话循环 ---------------- */

  async function chatWithTools(opts) {
    const o = opts || {};
    const apiKey = String(o.apiKey || '').trim();
    const base = String(o.base || 'https://api.deepseek.com').replace(/\/+$/, '');
    const model = o.model || 'deepseek-chat';
    const online = o.online !== false;
    if (!apiKey) throw new Error('还没填 API Key：点设置里的「API Key」，或者改用本地服务模式。');

    const convo = [{ role: 'system', content: systemPrompt({ online }) }].concat(o.messages || []);
    const toolList = online ? TOOLS : TOOLS_FAST;
    let searches = 0;
    let lookups = 0;
    lookupSources = [];

    const usage = { prompt: 0, completion: 0, total: 0, rounds: 0 };
    const maxRounds = online ? 12 : 5;      // 轮次上限（一次请求 = 一轮）
    const maxCalls = online ? 18 : 8;       // 工具调用总次数上限，防止一轮里塞很多次
    let toolCalls = 0;
    const asked = Object.create(null);      // 记下查过的关键词，重复查时提醒模型别绕圈

    const done = (fin, extra) => Object.assign(fin, {
      searches, lookups, sources: lookupSources.slice(), usage, online
    }, extra || {});

    function trackUsage(data, round) {
      usage.rounds = round + 1;
      if (data && data.usage) {
        const pIn = Number(data.usage.prompt_tokens) || 0;
        const pOut = Number(data.usage.completion_tokens) || 0;
        usage.prompt += pIn;
        usage.completion += pOut;
        usage.total += Number(data.usage.total_tokens) || (pIn + pOut);
      }
    }

    /* 发一次请求。tool_choice 被接口拒绝（某些兼容实现只认 auto/none）时自动退回 auto */
    async function callModel(msgs, choice, rounds) {
      const body = {
        model,
        messages: msgs,
        tools: toolList,
        tool_choice: choice || 'auto',
        temperature: 0.4,
        max_tokens: online ? 2000 : 1400
      };
      const send = async () => fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify(body)
      });
      let resp = await send();
      let raw = await resp.text();
      if (!resp.ok && typeof choice === 'object') {
        /* 不支持强制指定工具：退回 auto，同时靠提示词催它提交 */
        body.tool_choice = 'auto';
        resp = await send();
        raw = await resp.text();
      }
      if (!resp.ok) {
        let msg = raw;
        try { msg = JSON.parse(raw).error.message || raw; } catch (e) { /* 原样 */ }
        throw new Error(`模型接口返回 ${resp.status}：${String(msg).slice(0, 300)}`);
      }
      let data = null;
      try { data = JSON.parse(raw); } catch (e) { throw new Error('模型返回的不是 JSON'); }
      trackUsage(data, rounds);
      return data;
    }

    /* 轮次/次数用完时的最后一搏：只给 finish 一个工具，逼它交稿 */
    async function finalPush() {
      const lastUser = convo.filter(m => m.role === 'user').slice(-2);
      const msgs = [{ role: 'system', content: systemPrompt({ online }) }]
        .concat(lastUser)
        .concat([{
          role: 'user',
          content: '不要再检索了，现在就用已有的了解直接调用 finish：把最合适的标签放进 positive（10~22 个），reply 说明你选了什么。'
        }]);
      const onlyFinish = toolList.filter(t => t.function.name === 'finish');
      try {
        const resp = await fetch(base + '/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
          body: JSON.stringify({
            model,
            messages: msgs,
            tools: onlyFinish,
            tool_choice: { type: 'function', function: { name: 'finish' } },
            temperature: 0.3,
            max_tokens: online ? 2000 : 1400
          })
        });
        const raw = await resp.text();
        if (!resp.ok) return null;
        const data = JSON.parse(raw);
        trackUsage(data, maxRounds);
        const msg = data.choices && data.choices[0] && data.choices[0].message;
        const calls = (msg && msg.tool_calls) || [];
        for (const call of calls) {
          if (call.function && call.function.name === 'finish') {
            let args = {};
            try { args = JSON.parse(call.function.arguments || '{}'); } catch (e) { args = {}; }
            const fin = toolFinish(args);
            if (fin.positive.length || fin.texts.length) return done(fin, { note: '（检索轮次用完了，按已有信息直接提交）' });
          }
        }
        return null;
      } catch (e) {
        return null;
      }
    }

    for (let round = 0; round < maxRounds; round++) {
      const left = maxRounds - round;
      /* 快用完了就明说，别让模型自己猜还剩几轮 */
      if (left === 2 && !asked.__nudged) {
        asked.__nudged = true;
        convo.push({
          role: 'user',
          content: '（系统提醒）检索轮次快用完了。现在请立刻调用 finish 提交你目前最好的选择，不要再查新关键词。'
        });
      }
      const forceFinish = left === 1;

      const data = await callModel(convo, forceFinish ? { type: 'function', function: { name: 'finish' } } : 'auto', round);
      const msg = data.choices && data.choices[0] && data.choices[0].message;
      if (!msg) throw new Error('模型返回为空');

      const calls = msg.tool_calls || [];
      if (!calls.length) {
        const text = String(msg.content || '').trim();
        return done({
          reply: text || '（模型没有返回内容）',
          positive: [], negative: [], texts: [],
          note: '模型这次没有调用选词工具，可以再描述得具体一些。'
        });
      }

      convo.push({ role: 'assistant', content: msg.content || '', tool_calls: calls });

      for (const call of calls) {
        const name = call.function && call.function.name;
        let args = {};
        try { args = JSON.parse((call.function && call.function.arguments) || '{}'); } catch (e) { args = {}; }

        if (name === 'finish') {
          const fin = toolFinish(args);
          /* 空提交时催它补一次；但如果它是在如实说「没查到」，就别逼它，否则等于鼓励编造 */
          const honest = /没查到|查不到|没找到|无法确认|不确定|没有可靠/.test(fin.reply || '');
          if (!fin.positive.length && !fin.texts.length && !honest && round < maxRounds - 1) {
            convo.push({
              role: 'tool', tool_call_id: call.id,
              content: '你提交的 positive 是空的。请至少给出 10 个标签，再调用一次 finish。'
            });
            continue;
          }
          return done(fin);
        }

        toolCalls++;
        let result;
        if (name === 'search_tags') {
          const q = norm(args.query);
          const key = q + '|' + (args.category || '');
          searches++;
          result = toolSearchTags(args);
          if (asked[key]) {
            result = '（提示：这个关键词刚刚已经查过了，结果和上次一样，不要再重复检索；请直接挑标签然后 finish）\n' + result;
          } else {
            asked[key] = true;
          }
        } else if (name === 'tag_stats') {
          result = toolTagStats(args);
        } else if (name === 'lookup_character') {
          lookups++;
          try {
            result = await toolLookupCharacter(args);
          } catch (e) {
            result = '查证失败（网络问题）：' + String((e && e.message) || e) + '。请如实告诉用户没查到，不要编造。';
          }
        } else if (name === 'finish') {
          result = '同上';
        } else {
          result = '未知工具：' + name + '。只能用 search_tags / tag_stats / lookup_character / finish。';
        }
        convo.push({ role: 'tool', tool_call_id: call.id, content: result });

        /* 工具调用次数超了：这一轮跑完就不再给新机会，直接走最后提交 */
        if (toolCalls >= maxCalls) break;
      }
      if (toolCalls >= maxCalls && round < maxRounds - 1) {
        const fin = await finalPush();
        if (fin) return fin;
        break;
      }
    }

    /* 走到这里说明模型一直在检索、始终不交稿：兜底交一份，别把用户卡死在报错上 */
    const pushed = await finalPush();
    if (pushed) return pushed;

    return done({
      reply: '这次检索次数有点多，我先把能确定的部分给你；如果不够贴切，把要求再说细一点（人物、场景、动作、光线），我重新挑一遍。',
      positive: [], negative: [], texts: [],
      note: '工具调用到达上限，已停止（模型反复检索但没有提交选词，建议把描述写得更具体）。'
    });
  }

  const API = {
    chatWithTools, buildLibrary, resolveTag, toolSearchTags, toolFinish, systemPrompt, unwrapTag,
    toolLookupCharacter, takeSources, slugifyName, aggregateTags,
    setVision, baikeLookup, visionDescribe, charMatch, anilistCharacter
  };
  window.PG_AI = API;
  /* 测试与某些沙箱里 window 不是全局对象，再挂一份到 globalThis */
  try { if (typeof globalThis !== 'undefined' && globalThis !== window) globalThis.PG_AI = API; } catch (e) { /* ignore */ }
})();
