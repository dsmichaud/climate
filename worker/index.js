/* Hands out the stored airports' files from the storage bucket, to anyone who asks. It can only read.
   GET /stations/ID/FILE?v=..., /snow/index.json and /snow/ID.json.gz?v=..., the same under /canada/, and /snow/winters/YEAR.json.gz : the files listed below, nothing else in the bucket. The pages add v, so a file never changes at its address. */
const FILE = /^\/(stations\/[A-Z0-9]{3,5}\/(?:daily\.csv\.gz|ghcnd\.csv\.gz|extrema24\.json|history\.bin\.gz|specials\.bin\.gz)|(?:snow|canada)\/(?:index\.json|[A-Z0-9]{3,5}\.json\.gz)|snow\/winters\/(?:\d{4}|all)\.json\.gz)$/;
const OPEN = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...OPEN, 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Only GET', { status: 405, headers: { ...OPEN, Allow: 'GET, HEAD' } });
    const url = new URL(req.url), key = FILE.exec(url.pathname)?.[1];
    const none = () => new Response('Not found', { status: 404, headers: { ...OPEN, 'Cache-Control': 'no-store' } });
    if (!key) return none();
    const got = req.method === 'HEAD' ? await env.BUCKET.head(key) : await env.BUCKET.get(key, { onlyIf: req.headers });
    if (!got) return none();
    const headers = new Headers({ ...OPEN, ETag: got.httpEtag, 'Content-Type': key.endsWith('.json') ? 'application/json' : 'application/octet-stream',
      'Cache-Control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' });
    if (req.method === 'GET' && !got.body) return new Response(null, { status: 304, headers });
    headers.set('Content-Length', String(got.size));
    return new Response(got.body ?? null, { headers });
  },
};
