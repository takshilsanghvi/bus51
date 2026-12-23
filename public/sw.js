const CACHE='whereis51-static-v2.0.0';
const ASSETS=['/','/driver','/style.css','/common.js','/app.js','/driver.js','/icon.svg','/vendor/leaflet.js','/vendor/leaflet.css'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('whereis51-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
 event.respondWith(fetch(event.request).then(response=>{if(response.ok&&ASSETS.includes(u.pathname)){const copy=response.clone();caches.open(CACHE).then(c=>c.put(u.pathname,copy));}return response;}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(u.pathname==='/arrivals'?'/':u.pathname)||new Response('Offline',{status:503});}));
});
