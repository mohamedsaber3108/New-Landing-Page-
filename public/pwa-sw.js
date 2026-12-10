/* Dedicated worker. The build embeds CONFIG. Do not import into an unrelated worker. */
'use strict';
const CONFIG = {"name":"USAM","cachePrefix":"usam-pwa:usam-pwa:8a5edab282:","version":"7310bda98c4b8663","scope":"/","startUrl":"/","offlineUrl":"/pwa/offline","iconUrl":"/pwa/icons/icon-192.png","badgeUrl":"/pwa/icons/badge-96.png","precache":["/pwa/offline","/pwa/install.js","/pwa/config.json","/pwa/manifest.webmanifest","/pwa/icons/icon-192.png","/pwa/icons/icon-512.png","/pwa/icons/maskable-512.png","/pwa/icons/apple-touch-icon.png","/pwa/icons/badge-96.png","/pwa/offline.js","/pwa/offline.css"],"push":{"enabled":false}};
const CACHE = CONFIG.cachePrefix + CONFIG.version;
const ORIGIN = self.location.origin;
const absolute = path => new URL(path,ORIGIN).href;
const ALLOWED = new Set(CONFIG.precache.map(absolute));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // Never cache authenticated HTML, APIs or arbitrary browsing history.
    for(const url of ALLOWED) {
      const response=await fetch(new Request(url,{cache:'reload',credentials:'omit',redirect:'error'}));
      const control=response.headers.get('Cache-Control') || '';
      if(!response.ok || /no-store|private/i.test(control) || response.type==='opaque') throw new Error('Unsafe or unavailable precache asset: '+url);
      await cache.put(url,response);
    }
    // Waiting updates require a user click. First installation activates normally.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(CONFIG.cachePrefix) && key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='USAM_PWA_ACTIVATE') self.skipWaiting();
});
self.addEventListener('fetch',event=>{
  const request=event.request, url=new URL(request.url);
  if(request.method!=='GET' || url.origin!==ORIGIN || !url.pathname.startsWith(CONFIG.scope) || request.headers.has('Range') || request.headers.has('Authorization')) return;
  if(/\/(api|graphql)(\/|$)/i.test(url.pathname)) return;
  if(request.mode==='navigate') {
    event.respondWith((async()=>{
      try { return await fetch(request); }
      catch {
        const cache=await caches.open(CACHE);
        // A public page is available offline only when explicitly precached by the site owner.
        return (ALLOWED.has(url.href) ? await cache.match(url.href) : null) || await cache.match(absolute(CONFIG.offlineUrl)) || new Response('Offline. Please reconnect.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
  } else if(ALLOWED.has(url.href)) {
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return await cache.match(request) || fetch(request);
    })());
  }
});
self.addEventListener('push',event=>{
  if(!CONFIG.push.enabled) return;
  let data={};try{data=event.data?.json() || {};}catch{data={body:event.data?.text() || ''};}
  let target=absolute(CONFIG.startUrl);
  try { const candidate=new URL(data.url || target,ORIGIN);if(candidate.origin===ORIGIN && candidate.pathname.startsWith(CONFIG.scope)) target=candidate.href; } catch{}
  event.waitUntil(self.registration.showNotification(String(data.title || CONFIG.name).slice(0,100),{
    body:String(data.body || '').slice(0,500),icon:absolute(CONFIG.iconUrl),badge:absolute(CONFIG.badgeUrl),
    tag:typeof data.tag==='string'?data.tag.slice(0,80):undefined,data:{url:target}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  // Validate again; never open a cross-origin destination supplied by a notification payload.
  let target=absolute(CONFIG.startUrl);
  try{const url=new URL(event.notification.data?.url || target,ORIGIN);if(url.origin===ORIGIN && url.pathname.startsWith(CONFIG.scope)) target=url.href;}catch{}
  event.waitUntil((async()=>{
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})) {
      if(client.url===target && 'focus' in client) return client.focus();
    }
    return self.clients.openWindow(target);
  })());
});
