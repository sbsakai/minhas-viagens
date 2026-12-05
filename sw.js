const CACHE='viagens-v4.3';
const SHELL=['./','./index.html','./app.js?v=4.3','./receipt.js?v=4.3','./manifest.json','./icon.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.mode==='navigate'){try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok){await c.put('./index.html',r.clone());return r}}catch{}return await c.match('./index.html')||Response.error()}
 const cached=await c.match(e.request);if(cached)return cached;
 // The engine and models are byte-for-byte unchanged from 4.0. Reuse only those cached assets.
 if(u.href.startsWith(new URL('ocr-assets/',self.registration.scope).href)){const old42=await caches.open('viagens-v4.2');const old41=await caches.open('viagens-v4.1');const old40=await caches.open('viagens-v4');const previous=await old42.match(e.request)||await old41.match(e.request)||await old40.match(e.request);if(previous){try{await c.put(e.request,previous.clone())}catch{}return previous}}
 const r=await fetch(e.request);if(r.ok)try{await c.put(e.request,r.clone())}catch{}return r})());
});
