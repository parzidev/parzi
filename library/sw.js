/* Scope is deliberately restricted to /library/. PDF bytes live in IndexedDB. */
const CACHE = 'galata-reader-v7-pdfjs-6.5.438';
const SHELL = ['./reader.html','./reader.css','./reader.mjs','../js/galata-catalog.js','./vendor/assets.json'];
self.addEventListener('install', event => {
 event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
   const response = await fetch(new URL('./vendor/assets.json',self.registration.scope),{cache:'reload'});
   if (!response.ok) throw new Error('Asset manifest unavailable');
   const assets = await response.json();
   await cache.addAll([...SHELL,...assets].map(path => new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  } catch (error) { await caches.delete(CACHE); throw error; }
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event => {
 event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('galata-reader-') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener('message',event => {
 if (event.data?.type !== 'galata:offline-ready') return;
 event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const results = await Promise.all(SHELL.map(path => cache.match(new URL(path,self.registration.scope))));
  event.ports[0]?.postMessage({ready:results.every(Boolean)});
 })());
});
self.addEventListener('fetch',event => {
 if (event.request.method !== 'GET') return;
 const url = new URL(event.request.url), scope = new URL(self.registration.scope);
 if (url.origin !== scope.origin) return;
 const catalog = new URL('../js/galata-catalog.js',scope).pathname;
 if (!url.pathname.startsWith(scope.pathname) && url.pathname !== catalog) return;
 event.respondWith((async () => {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request,{ignoreSearch:true});
  if (cached) return cached;
  return fetch(event.request);
 })());
});
