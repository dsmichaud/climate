// No IPs, exact locations, paths, referrers or timestamps in the database.
const origin='https://dsmichaud.github.io';
export default {
  async fetch(request,env){
    const headers={'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','Content-Type':'application/json'};
    const reply=(data,status=200)=>new Response(JSON.stringify(data),{headers,status});
    if(new URL(request.url).pathname!=='/counts')return reply({},404);
    if(request.method==='POST'){
      if(request.headers.get('Origin')!==origin||!request.headers.get('Content-Type')?.startsWith('text/plain'))return reply({},403);
      if(+request.headers.get('Content-Length')>64)return reply({},413);
      const token=await request.text();
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(token))return reply({},400);
      const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
      const day=new Date().toISOString().slice(0,10);
      const code=request.cf?.country;
      const country=/^[A-Z]{2}$/.test(code)&&code!=='XX'?code:'ZZ';
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO visitors VALUES (?,?,?)').bind(id,country,day),
        env.DB.prepare('INSERT INTO totals VALUES (?,1,?) ON CONFLICT(country) DO UPDATE SET views=views+1').bind(country,day)
      ]);
    }else if(request.method!=='GET')return reply({},405);
    const {results}=await env.DB.prepare('SELECT t.country,t.views,t.first_day,COUNT(v.browser) AS visitors FROM totals t LEFT JOIN visitors v ON v.country=t.country GROUP BY t.country ORDER BY t.views DESC').all();
    return reply(results);
  }
};
