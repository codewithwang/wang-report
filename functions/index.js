/**
 * Prefer the newest identified publication release, regardless of edition markup.
 * Release version is the reading/serving contract generation, not a story date.
 * Legacy unstamped pages cannot outrank an identified morning board.
 */
function releaseVersion(html) {
  const id=html.match(/name="wr-publication-id" content="([a-f0-9]{64})"/)?.[1];
  const at=Date.parse(html.match(/name="wr-built-at" content="([^"]+)"/)?.[1]||'');
  const version=Number(html.match(/name="wr-release-version" content="(\d+)"/)?.[1]||1);
  return id&&Number.isFinite(at)&&Number.isSafeInteger(version)&&version>0?{version,at}:null;
}
function newerRelease(a,b) {
  const x=releaseVersion(a),y=releaseVersion(b);
  return !!x&&(!y||x.version>y.version||(x.version===y.version&&x.at>y.at));
}
// The homepage changes independently of a static Pages deployment. A client
// must revalidate this HTML before reusing a previous edition.
const homepageCache = 'no-cache';
function homepage(response, source) {
  const headers = new Headers(response.headers);
  headers.set('cache-control',homepageCache);
  if (source) headers.set('x-wr-front',source);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
export async function onRequestGet({ env, next }) {
  const deployed=await next();
  let html;
  try { html=await env.SUBSCRIBERS?.get('board:html'); } catch { return homepage(deployed); }
  if(!html)return homepage(deployed);
  if(deployed.ok){
    const staticHtml=await deployed.clone().text();
    if(newerRelease(staticHtml,html))return homepage(deployed,'static-newer-release');
    // An unidentified KV value must not displace a valid identified Pages copy.
    if(!releaseVersion(html)&&releaseVersion(staticHtml))return homepage(deployed);
  }
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':homepageCache,'x-wr-front':'kv'}});
}
