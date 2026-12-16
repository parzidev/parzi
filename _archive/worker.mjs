export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const allowed = path === '/HEAD' || path === '/info/refs' || path === '/objects/info/packs'
      || /^\/objects\/pack\/pack-[0-9a-f]{40}\.(pack|idx)$/.test(path);
    const gitProbe = /^\/objects\/[0-9a-f]{2}\/[0-9a-f]{38}$/.test(path)
      || path === '/objects/info/alternates' || path === '/objects/info/http-alternates';
    if (gitProbe) return new Response(null, { status: 404 });
    if (!allowed) return fetch(request);
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    // Dumb HTTP discovery must also answer Git's initial ?service query.
    url.search = '';
    const response = await env.ASSETS.fetch(new Request(url, { method: request.method }));
    const headers = new Headers(response.headers);
    headers.set('Content-Type', path.endsWith('.pack') ? 'application/x-git-packed-objects'
      : path.endsWith('.idx') ? 'application/x-git-packed-objects-toc' : 'text/plain; charset=utf-8');
    headers.set('Cache-Control', path.startsWith('/objects/pack/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    return new Response(response.body, { status: response.status, headers });
  }
};
