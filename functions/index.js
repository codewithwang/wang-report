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
export async function onRequestGet({ env, next }) {
  const deployed=await next();
  let html;
  try { html=await env.SUBSCRIBERS?.get('board:html'); } catch { return deployed; }
  if(!html)return deployed;
  if(deployed.ok){
    const staticHtml=await deployed.clone().text();
    if(newerRelease(staticHtml,html)){
      const headers=new Headers(deployed.headers);
      headers.set('x-wr-front','static-newer-release');
      headers.set('cache-control','public, max-age=60');
      return new Response(staticHtml,{status:deployed.status,headers});
    }
    // An unidentified KV value must not displace a valid identified Pages copy.
    if(!releaseVersion(html)&&releaseVersion(staticHtml))return deployed;
  }
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=60','x-wr-front':'kv'}});
}
