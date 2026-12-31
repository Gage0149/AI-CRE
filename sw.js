const VERSION = 'aihuihua-ai-cre-prompt-generator-v34';
const PRECACHE = ['./','index.html','style.css?v=20261230-v3','premium.css?v=20261230-v1','premium.js?v=20261230-v3','site-shell.js?v=20261229-p0','app.js?v=20261230-pose-fix','theme.js','style.css','app.js','image-providers.js','studio.js','extras.js','zip.js','history.js','i18n.js','references.js','site-shell.js','content/gallery.json','content/portfolio.json','config/prompt-menus.json','config/collection-menus.json','content/videos.json','content/tags.json','tag-content.js','tag-content.js?v=1','tag-library.js','assets/tag-no-preview.webp','favicon.svg','prompt-generator/index.html','prompt-generator/index.html?v=5','prompt-generator/base.css','prompt-generator/studio.css','prompt-generator/studio.css?v=4','prompt-generator/theme-init.js','prompt-generator/theme-init.js?v=2','prompt-generator/tags-core.js','prompt-generator/tags-character.js','prompt-generator/tags-world.js','prompt-generator/tags-extra.js','prompt-generator/tags-text.js','prompt-generator/tags-nsfw.js','prompt-generator/characters.js','prompt-generator/presets.js','prompt-generator/dictionary.js','prompt-generator/danbooru-hot.js','prompt-generator/ai.js','prompt-generator/generator.js','prompt-generator/generator.js?v=5','prompt-generator/modal-scroll.js','prompt-generator/modal-scroll.js?v=2'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => (key.startsWith('posewear-') || key.startsWith('gallery-') || key.startsWith('aihuihua-')) && key !== VERSION).map(key => caches.delete(key))
  )));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    let response;
    try { response = await fetch(request, /\/(?:config|content|gallery)\/.*\.json$/.test(url.pathname) ? {cache:'no-store'} : {}); }
    catch (error) { return await cache.match(request) || Promise.reject(error); }
    if (response.ok && response.status === 200 && !response.redirected) {
      event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    }
    return response;
  })());
});
