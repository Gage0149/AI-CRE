// AI-CRE 后端发布 Worker：GitHub 令牌只存在这里的 Secret 里，网页端永远看不到。
// 需要两个 Secret：GITHUB_TOKEN（fine-grained，只给 Gage0149/AI-CRE 的 Contents 读写）
//                  ADMIN_PASSWORD（你自己定的管理员密码）
const REPO = 'Gage0149/AI-CRE';
const ALLOWED_ORIGIN = 'https://ai.wyfing.top';
const ALLOWED_PATH = /^(content\/[a-z0-9_-]+\.json|config\/[a-z0-9_-]+\.json|gallery\/[a-z0-9_/-]+\.json|[a-z]+\.json)$/;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });
}
function utf8Base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (request.method !== 'POST') return json({ error: '只接受 POST' }, 405, origin);
    const pass = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!env.ADMIN_PASSWORD || pass !== env.ADMIN_PASSWORD) return json({ error: '管理员密码不对' }, 401, origin);
    const url = new URL(request.url);
    if (url.pathname === '/verify') return json({ ok: true }, 200, origin);
    if (url.pathname !== '/publish') return json({ error: '路径不存在' }, 404, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: '请求格式不对' }, 400, origin); }
    const files = Array.isArray(body.files) ? body.files : [];
    if (!files.length || files.length > 20) return json({ error: '文件数量不对' }, 400, origin);
    const headers = { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ai-cre-publish' };
    for (const file of files) {
      if (!ALLOWED_PATH.test(file.path || '') || typeof file.content !== 'string') return json({ error: '不允许发布的文件：' + file.path }, 400, origin);
      const api = 'https://api.github.com/repos/' + REPO + '/contents/' + file.path.split('/').map(encodeURIComponent).join('/');
      let sha = '';
      const existing = await fetch(api + '?ref=main', { headers });
      if (existing.ok) sha = (await existing.json()).sha || '';
      else if (existing.status !== 404) return json({ error: '读取 ' + file.path + ' 失败 HTTP ' + existing.status }, 502, origin);
      const response = await fetch(api, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '后台发布：' + file.path, content: utf8Base64(file.content), branch: 'main', ...(sha ? { sha } : {}) }) });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        return json({ error: '发布 ' + file.path + ' 失败 HTTP ' + response.status + ' ' + (detail.message || '') }, 502, origin);
      }
    }
    return json({ ok: true, count: files.length }, 200, origin);
  },
};
