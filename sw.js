// Manual-only release. Caches the application shell, not receipt images or an OCR engine.
const CACHE='viagens-v5-manual';
const SHELL=['./','./index.html','./app.js?v=5.0','./manifest.json','./icon.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),scope=self.registration.scope;if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(scope))return;
 if(e.request.mode!=='navigate'&&!SHELL.slice(1).some(path=>new URL(path,scope).href===u.href))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.mode==='navigate'){try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok){await c.put('./index.html',r.clone());return r}}catch{}return await c.match('./index.html')||Response.error()}
 const cached=await c.match(e.request);if(cached)return cached;const r=await fetch(e.request);if(r.ok)try{await c.put(e.request,r.clone())}catch{}return r})());
});
