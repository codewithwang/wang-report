/**
 * GET /desk/<id> (Cloudflare Pages Function, 2026-09-29).
 *
 * Serves the simple desk pages from Workers KV (key desk:<id>), which
 * pages/board-refresh.js rewrites every 30 minutes alongside the front, so the
 * headlines stay as fresh as "/". Falls through to the static desk/<id>.html
 * when the key is missing (deleting the keys is a complete rollback).
 */
async function serve({ env, params, next }) {
  const kv = env.SUBSCRIBERS;
  const id = String(params.id || '').replace(/\.html$/, '');
  if (!kv || !/^[a-z-]{2,20}$/.test(id)) return next();
  const deployed = await next();
  let html;
  try { html = await kv.get(`desk:${id}`); } catch { return deployed; }
  if (!html) return deployed;
  if (deployed.ok) {
    const staticHtml = await deployed.clone().text();
    const built = text => text.match(/name="wr-built-at" content="([^"]+)"/)?.[1] || '';
    if (built(staticHtml) > built(html)) {
      const headers = new Headers(deployed.headers);
      headers.set('x-wr-front', 'static-newer-build');
      headers.set('cache-control', 'public, max-age=60');
      return new Response(staticHtml, {status: deployed.status, headers});
    }
  }
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-wr-front': 'kv' },
  });
}

export async function onRequestGet(context) {
  const response=await serve(context);
  if(context.params.id!=='cyber'||!context.request||!response.ok)return response;
  const format=new URL(context.request.url).searchParams.get('format');
  if(format!=='json'&&format!=='csv')return response;
  const html=await response.text();
  const payload=html.match(/<script type="application\/json" id="signal-export">([\s\S]*?)<\/script>/);
  if(!payload)return new Response('Signal feed unavailable',{status:503});
  const snapshot=JSON.parse(payload[1]);
  const headers={'content-type':format==='json'?'application/json; charset=utf-8':'text/csv; charset=utf-8','cache-control':'no-cache','x-wr-signal-revision':snapshot.json.revision};
  if(format==='csv')headers['content-disposition']='attachment; filename="wang-report-signals.csv"';
  return new Response(format==='json'?JSON.stringify(snapshot.json):snapshot.csv,{headers});
}
