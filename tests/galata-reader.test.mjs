import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';
const root = new URL('../library/',import.meta.url);
const source = await readFile(new URL('sw.js',root),'utf8');
const assets = JSON.parse(await readFile(new URL('vendor/assets.json',root),'utf8'));
function worker({failInstall=false,offline=false}={}) {
 const listeners = {}, entries = new Map(), deleted = [], scope = 'https://example.org/library/';
 const cache = {
  async addAll(requests) { if (failInstall) throw new Error('network failure'); for (const request of requests) entries.set(request.url,new Response('cached')); },
  async match(request) { return entries.get(typeof request === 'string' ? request : request.url || request.href); }
 };
 const context = {
  URL, Request, Response,
  caches:{async open(){return cache;},async keys(){return ['galata-reader-old','other-site'];},async delete(name){deleted.push(name);return true;}},
  fetch:async () => {if (offline) throw new Error('offline'); return Response.json(assets);},
  self:{registration:{scope},addEventListener(type,fn){listeners[type]=fn;},async skipWaiting(){},clients:{async claim(){}}}
 };
 vm.runInNewContext(source,context);
 async function event(type,extra={}) { let pending; listeners[type]({...extra,waitUntil(value){pending=value;}}); await pending; }
 return {listeners,event,entries,deleted};
}
test('every offline PDF support asset is local and licensed',async () => {
 assert(assets.some(path => path.endsWith('pdf.worker.mjs')));
 assert(assets.some(path => path.endsWith('LICENSE')));
 assert(assets.some(path => path.endsWith('.wasm')));
 for (const path of assets) { assert(path.startsWith('./vendor/pdfjs/')); await access(new URL(path,root)); }
});
test('install caches full shell and renderer; activation preserves unrelated caches',async () => {
 const w = worker(); await w.event('install');
 assert(w.entries.has('https://example.org/library/reader.html'));
 assert(w.entries.has('https://example.org/js/galata-catalog.js'));
 assert.equal(w.entries.size,assets.length+5);
 await w.event('activate'); assert.deepEqual(w.deleted,['galata-reader-old']);
 let reply; await w.event('message',{data:{type:'galata:offline-ready'},ports:[{postMessage(value){reply=value;}}]});
 assert.equal(reply.ready,true);
});
test('failed shell update fails installation and removes incomplete new cache',async () => {
 const w = worker({failInstall:true}); await assert.rejects(w.event('install'),/network failure/);
 assert.equal(w.deleted.length,1); assert.match(w.deleted[0],/^galata-reader-v/);
});
test('saved direct reader navigation and worker assets resolve without network',async () => {
 const w = worker(); await w.event('install');
 for (const path of ['reader.html','vendor/pdfjs/legacy/build/pdf.worker.mjs','../js/galata-catalog.js']) {
  let result; w.listeners.fetch({request:new Request(new URL(path,'https://example.org/library/')),respondWith(value){result=value;}});
  assert.equal(await (await result).text(),'cached');
 }
 let intercepted = false;
 w.listeners.fetch({request:new Request('https://archive.parzi.dev/public/01-tr.pdf'),respondWith(){intercepted=true;}});
 assert.equal(intercepted,false);
});
test('offline readiness uses library registration even if a root worker is already ready',async () => {
 const reader = await readFile(new URL('reader.mjs',root),'utf8');
 const setup = reader.slice(reader.indexOf('async function setupOffline()'),reader.indexOf('function offlineReady()'));
 let registered, sent = false;
 const registration = {active:{postMessage(data,ports){sent = data.type === 'galata:offline-ready'; ports[0].reply({ready:true});}},addEventListener(){},removeEventListener(){}};
 class Channel { constructor(){this.port1={};this.port2={reply:data=>this.port1.onmessage({data})};} }
 const context = vm.createContext({navigator:{serviceWorker:{ready:Promise.resolve({active:{postMessage(){throw Error('wrong root worker');}}}),async register(url,options){registered={url,scope:options.scope};return registration;}}},MessageChannel:Channel,setTimeout,clearTimeout});
 vm.runInContext(setup,context);
 assert.equal(await vm.runInContext('setupOffline()',context),registration);
 assert.deepEqual(registered,{url:'./sw.js',scope:'./'}); assert.equal(sent,true);
});
