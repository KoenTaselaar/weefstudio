const CACHE = 'paint3k-v1.6';
const PREFIX = 'paint3k-';
const KERN = ['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png','./icon-maskable-512.png'];
const NIETS = ()=>new Response('Geen verbinding en nog niets in de cache.', {status:503, headers:{'Content-Type':'text/plain;charset=utf-8'}});
self.addEventListener('install', e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(KERN.map(u=>new Request(u, {cache:'no-cache'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.startsWith(PREFIX) && !k.startsWith('paint3k-beta-') && k!==CACHE || k.startsWith('weefstudio2-') || k==='weefstudio-v16').map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e=>{
  if(e.request.method!=='GET') return;
  const url = new URL(e.request.url);
  if(url.origin!==location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(e.request.mode==='navigate'){
      // de pagina zelf: eerst het net (hooguit 3 s wachten, en pas als hij helemaal binnen is), anders de cache — zo zie je een nieuwe versie bij de eerstvolgende start
      const vers = fetch(e.request.url, {cache:'no-cache', credentials:'same-origin'}).then(async r=>{
        if(!r.ok) throw new Error('antwoord '+r.status);
        const heel = new Response(await r.blob(), {headers:{'Content-Type':r.headers.get('Content-Type') || 'text/html;charset=utf-8'}});
        await c.put(e.request, heel.clone()).catch(()=>{}); return heel;
      });
      e.waitUntil(vers.catch(()=>{}));                 // te traag voor nu: dan staat hij klaar voor de volgende keer
      try{ return await Promise.race([vers, new Promise((_, nee)=>setTimeout(()=>nee(new Error('traag')), 3000))]); }catch(err){}
      return (await c.match(e.request, {ignoreSearch:true})) || (await c.match('./index.html')) || (await c.match('./')) || vers.catch(NIETS);
    }
    const hit = await c.match(e.request, {ignoreSearch:true});
    const vers = fetch(e.request).then(r=>{ if(r && r.ok) c.put(e.request, r.clone()); return r; }).catch(()=>null);
    if(hit){ e.waitUntil(vers); return hit; }
    return (await vers) || NIETS();
  }));
});
