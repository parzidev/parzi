import * as pdfjs from './vendor/pdfjs/legacy/build/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/legacy/build/pdf.worker.mjs', import.meta.url).href;
const $ = id => document.getElementById(id);
const controls = ['previous','next','page','out','in','fit'];
const managementReader = location.origin === 'https://archive.parzi.dev' && location.pathname === '/library/reader.html';
const API = managementReader ? '../books/' : 'https://archive.parzi.dev/public/';
const credentials = managementReader ? 'same-origin' : 'omit';
let pdf, bytes, edition, page = 1, zoom = 1, rendering, textRendering, generation = 0, loadGeneration = 0, saved = false, workerReady;
const memory = new Map();
function read(key) { try { return localStorage.getItem(key); } catch { return memory.get(key); } }
function write(key, value) { try { localStorage.setItem(key, value); } catch { memory.set(key, value); } }
const themes = ['light','dark','black'];
function setTheme(value) {
 const theme = themes.includes(value) ? value : 'light';
 document.documentElement.dataset.readerTheme = theme; $('theme').value = theme;
}
setTheme(read('galata:reader-theme'));
$('theme').onchange = event => { setTheme(event.target.value); write('galata:reader-theme',event.target.value); };
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error',error); }
function keyOf(id, lang) { return `${String(id).padStart(2,'0')}-${lang}`; }
function selection() {
 const params = new URLSearchParams(location.hash.slice(1));
 const id = Number(params.get('id')), lang = params.get('lang') || 'tr';
 if (!Number.isInteger(id) || id < 1 || id > 999 || !['tr','en'].includes(lang)) return null;
 const book = (window.GalataCatalog || []).find(book => Number(book.id) === id);
 return {id,lang,key:keyOf(id,lang),title:book?.en || book?.title || `Book ${id}`,local:params.get('local') === '1'};
}
function displayTitle(record) {
 const book = (window.GalataCatalog || []).find(book => Number(book.id) === Number(record.id));
 return book?.en || book?.title || record.title || `Book ${record.id}`;
}
let database;
function db() {
 if (database) return database;
 database = new Promise((resolve,reject) => {
  if (!globalThis.indexedDB) return reject(new Error('Device storage is unavailable.'));
  const request = indexedDB.open('galata-reader',1);
  request.onupgradeneeded = () => request.result.createObjectStore('editions',{keyPath:'key'});
  request.onsuccess = () => { const value = request.result; value.onversionchange = () => { value.close(); database = null; }; resolve(value); };
  request.onerror = () => { database = null; reject(request.error); };
  request.onblocked = () => { database = null; reject(new Error('Storage is open in another tab.')); };
 });
 return database;
}
async function stored(action, value) {
 const database = await db();
 return new Promise((resolve,reject) => {
  const transaction = database.transaction('editions', action === 'get' || action === 'getAll' ? 'readonly' : 'readwrite');
  const request = transaction.objectStore('editions')[action](value);
  transaction.oncomplete = () => resolve(request.result);
  transaction.onerror = transaction.onabort = () => reject(transaction.error || request.error || new Error('Device storage failed.'));
 });
}
async function setupOffline() {
 if (!('serviceWorker' in navigator)) throw new Error('Offline storage is not supported by this browser.');
 const registration = await navigator.serviceWorker.register('./sw.js', {scope:'./'});
 const worker = await new Promise((resolve,reject) => {
  let candidate, timeout;
  const finish = (error,value) => { clearTimeout(timeout); registration.removeEventListener('updatefound',watch); candidate?.removeEventListener('statechange',check); error ? reject(error) : resolve(value); };
  const check = () => {
   if (registration.active) finish(null,registration.active);
   else if (candidate?.state === 'activated') finish(null,candidate);
   else if (candidate?.state === 'redundant') finish(new Error('Could not prepare offline files. Check your connection and try again.'));
  };
  const watch = () => { candidate?.removeEventListener('statechange',check); candidate = registration.installing || registration.waiting; candidate?.addEventListener('statechange',check); check(); };
  timeout = setTimeout(() => finish(new Error('Could not prepare offline files. Check your connection and try again.')),30000);
  registration.addEventListener('updatefound',watch); watch();
 });
 await new Promise((resolve,reject) => {
  const channel = new MessageChannel();
  const timeout = setTimeout(() => reject(new Error('Could not verify offline files.')),10000);
  channel.port1.onmessage = event => { clearTimeout(timeout); event.data?.ready ? resolve() : reject(new Error('Offline files are missing. Reload this page while online.')); };
  worker.postMessage({type:'galata:offline-ready'},[channel.port2]);
 });
 return registration;
}
function offlineReady() { return workerReady ||= setupOffline().catch(error => { workerReady = null; throw error; }); }
function updateControls() {
 for (const id of controls) $(id).disabled = !pdf;
 $('previous').disabled = !pdf || page <= 1;
 $('next').disabled = !pdf || page >= pdf.numPages;
 $('save').disabled = !pdf || !bytes || !edition || saved;
 $('save').textContent = saved ? 'Saved' : 'Save';
 $('page').value = page; $('pages').textContent = `/ ${pdf?.numPages || '—'}`;
}
function progressKey() { return `galata:page:${edition.key}`; }
async function render() {
 if (!pdf) return;
 const current = ++generation;
 const previousRender = rendering; rendering?.cancel(); textRendering?.cancel();
 const document = pdf, target = page;
 try {
  const sheet = await document.getPage(target);
  await previousRender?.promise.catch(() => {});
  if (current !== generation) return;
  const available = Math.max(160,$('viewport').clientWidth - (innerWidth <= 600 ? 16 : 48));
  const size = sheet.getViewport({scale:1});
  const scale = Math.min(available, 830) / size.width * zoom;
  const viewport = sheet.getViewport({scale});
  const ratio = Math.min(devicePixelRatio || 1,2, Math.sqrt(14000000 / (viewport.width * viewport.height)));
  const canvas = $('canvas');
  canvas.width = Math.floor(viewport.width * ratio); canvas.height = Math.floor(viewport.height * ratio);
  canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`;
  $('paper').style.width = `${viewport.width}px`; $('paper').style.height = `${viewport.height}px`;
  $('paper').style.setProperty('--total-scale-factor',scale);
  canvas.setAttribute('aria-label',`${edition.title}, page ${target}`);
  $('text-layer').replaceChildren();
  rendering = sheet.render({canvasContext:canvas.getContext('2d'),viewport,transform:ratio === 1 ? null : [ratio,0,0,ratio,0,0]});
  await rendering.promise;
  if (current !== generation) return;
  textRendering = new pdfjs.TextLayer({textContentSource:sheet.streamTextContent(),container:$('text-layer'),viewport});
  await textRendering.render();
 } catch (error) { if (current === generation && !['RenderingCancelledException','AbortException'].includes(error.name)) status('Could not display page. Try another page.',true); }
}
function go(value) {
 if (!pdf) return;
 page = Math.max(1,Math.min(pdf.numPages,Math.round(Number(value) || 1)));
 write(progressKey(),String(page)); updateControls(); $('viewport').scrollTo(0,0); void render();
}
async function open(data, info, isSaved) {
 const token = ++loadGeneration;
 ++generation; rendering?.cancel(); textRendering?.cancel();
 $('viewport').scrollTo(0,0);
 pdf?.destroy(); pdf = null; bytes = data; edition = info; saved = isSaved; zoom = 1;
 $('import').disabled = false;
 $('title').textContent = info.title; $('edition').textContent = info.lang === 'tr' ? 'TURKISH PDF' : 'ENGLISH PDF';
 document.title = `${info.title} · Galata`; updateControls(); status('Opening PDF…');
 try {
  const asset = path => new URL(`./vendor/pdfjs/${path}/`,import.meta.url).href;
  const task = pdfjs.getDocument({data:data.slice(),cMapUrl:asset('cmaps'),cMapPacked:true,standardFontDataUrl:asset('standard_fonts'),wasmUrl:asset('wasm'),iccUrl:asset('iccs'),isEvalSupported:false});
  const loaded = await task.promise;
  if (token !== loadGeneration) { loaded.destroy(); return; }
  pdf = loaded; page = Math.max(1,Math.min(pdf.numPages,Number(read(progressKey())) || info.page || 1));
  $('saved').hidden = true; updateControls(); status(isSaved ? 'Saved on this device · Available offline' : ''); void render();
 } catch (error) { if (token === loadGeneration) { bytes = null; updateControls(); status('Could not open PDF. Choose a valid, unencrypted PDF.',true); } }
}
let routeGeneration = 0;
async function route() {
 const token = ++routeGeneration, info = selection();
 if (!info) { await showSaved(); return; }
 ++loadGeneration; ++generation; rendering?.cancel(); textRendering?.cancel();
 pdf?.destroy(); pdf = null; bytes = null; saved = false; updateControls();
 $('canvas').width = 0; $('canvas').height = 0; $('paper').style.height = '0px'; $('text-layer').replaceChildren();
 edition = info;
 $('import').disabled = false;
 $('title').textContent = info.title; $('edition').textContent = info.lang === 'tr' ? 'TURKISH PDF' : 'ENGLISH PDF';
 if (info.local) { status('Choose a PDF.'); $('import').focus(); return; }
 status('Opening book…');
 try { const record = await stored('get',info.key); if (token !== routeGeneration) return; if (record) { await open(new Uint8Array(await record.blob.arrayBuffer()),{...info,title:displayTitle(record)},true); return; } } catch { /* Reading from the server remains available when device storage is unavailable. */ }
 if (token !== routeGeneration) return;
 if (info.id > 14) {
  try {
   const response = await fetch(API + 'catalog.json',{credentials,referrerPolicy:'no-referrer'});
   const book = (await response.json()).find(row => row?.id === info.id);
   if (token !== routeGeneration) return;
   if (book && typeof book.title === 'string') info.title = String(book.en || book.title).slice(0,150);
  } catch { /* A direct link can still read a numbered edition. */ }
 }
 if (token !== routeGeneration) return;
 try {
  const response = await fetch(`${API}${info.key}.pdf`,{credentials,referrerPolicy:'no-referrer'});
  if (!response.ok) throw new Error(String(response.status));
  const data = new Uint8Array(await response.arrayBuffer());
  if (token !== routeGeneration) return;
  await open(data,info,false);
 } catch { if (token === routeGeneration) status(navigator.onLine ? 'This edition is not on the server yet. Use Open PDF to choose a file.' : 'You are offline. Open a saved book.',true); }
}
async function showSaved() {
 $('saved').hidden = false;
 const list = $('saved-list'); list.replaceChildren();
 if (!pdf) status('');
 $('import').disabled = !edition;
 try {
  const records = (await stored('getAll')).sort((a,b) => a.key.localeCompare(b.key));
  if (!records.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'No saved books.'; list.append(empty); }
  for (const record of records) {
   const row = document.createElement('div'); row.className = 'saved-row';
   const button = document.createElement('button'); button.className = 'saved-open';
   const title = document.createElement('strong'); title.textContent = displayTitle(record);
   const detail = document.createElement('small'); detail.textContent = `${record.lang === 'tr' ? 'Turkish PDF' : 'English PDF'} · page ${read(`galata:page:${record.key}`) || record.page || 1}`;
   button.append(title,detail); button.onclick = async () => {
    const hash = `id=${String(record.id).padStart(2,'0')}&lang=${record.lang}`;
    history.replaceState(null,'',`#${hash}`); ++routeGeneration;
    try { await open(new Uint8Array(await record.blob.arrayBuffer()),{...record,title:displayTitle(record)},true); } catch { status('Could not open saved book. Save it again.',true); }
   };
   const remove = document.createElement('button'); remove.className = 'saved-delete'; remove.textContent = 'Delete'; remove.setAttribute('aria-label',`Delete ${displayTitle(record)}`);
   remove.onclick = async () => { try { await stored('delete',record.key); if (edition?.key === record.key) { saved = false; updateControls(); } await showSaved(); } catch { status('Could not delete saved book.',true); } };
   row.append(button,remove); list.append(row);
  }
 } catch { const message = document.createElement('p'); message.textContent = 'Cannot access device storage.'; list.append(message); }
}
$('save').onclick = async () => {
 if (!pdf || !bytes || !edition) return;
 const data = bytes, info = {...edition}, currentPage = page;
 $('save').disabled = true; status('Preparing offline copy…');
 try {
  await offlineReady();
  await stored('put',{...info,page:currentPage,blob:new Blob([data],{type:'application/pdf'}),savedAt:Date.now()});
  if (edition?.key === info.key && bytes === data) { saved = true; status('Saved on this device · Available offline'); }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
 } catch (error) { status(error.name === 'QuotaExceededError' ? 'Not enough device storage. Delete a saved book.' : error instanceof DOMException ? 'Browser storage is unavailable.' : error.message || 'Could not save book.',true); }
 updateControls();
};
$('import').onclick = () => $('file').click();
async function importFile(file, title) {
 if (!file) return;
 if (!edition) { status('Choose a book from the library first.',true); return; }
 const info = {...edition}, token = ++routeGeneration;
 if (typeof title === 'string' && title.trim()) info.title = title.trim().slice(0,150);
 try { const contents = await file.arrayBuffer(); if (token === routeGeneration) await open(new Uint8Array(contents),info,false); } catch { status('Could not read file.',true); }
}
$('file').onchange = event => {
 const file = event.target.files[0]; event.target.value = '';
 void importFile(file);
};
addEventListener('message', event => {
 if (parent === window || event.source !== parent || event.origin !== location.origin || event.data?.type !== 'galata:import' || !edition?.local) return;
 if (event.data.file instanceof File) void importFile(event.data.file, event.data.title);
});
$('previous').onclick = () => go(page-1); $('next').onclick = () => go(page+1);
$('page-form').onsubmit = event => { event.preventDefault(); go($('page').value); $('page').blur(); };
$('out').onclick = () => { zoom = Math.max(.5,zoom-.15); void render(); };
$('in').onclick = () => { zoom = Math.min(3,zoom+.15); void render(); };
$('fit').onclick = () => {
 zoom = 1; $('viewport').scrollTo(0,0); void render();
};
$('library').onclick = showSaved;
$('dismiss').onclick = () => {
 if (!edition) $('close').click();
 else $('saved').hidden = true;
};
$('close').onclick = () => {
 if (parent !== window) parent.postMessage({type:'galata:close-reader'},location.origin);
 else location.href = managementReader ? '../' : '../galata.html#library' + (edition?.id ? '/' + String(edition.id).padStart(2,'0') : '');
};
addEventListener('hashchange',route);
addEventListener('keydown',event => {
 if (event.key === 'Escape') { event.preventDefault(); if (!$('saved').hidden && pdf) $('dismiss').click(); else $('close').click(); return; }
 if (event.target.matches('input,button,select') || !$('saved').hidden) return;
 if (['ArrowRight','PageDown'].includes(event.key)) { event.preventDefault(); go(page+1); }
 if (['ArrowLeft','PageUp'].includes(event.key)) { event.preventDefault(); go(page-1); }
 if (event.key === 'Home') go(1); if (event.key === 'End' && pdf) go(pdf.numPages);
});
let resizeTimer, touch;
addEventListener('resize',() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render,150); });
$('viewport').addEventListener('touchstart',event => { touch = event.touches.length === 1 ? {x:event.touches[0].clientX,y:event.touches[0].clientY,time:Date.now()} : null; },{passive:true});
$('viewport').addEventListener('touchend',event => {
 if (!touch || event.changedTouches.length !== 1 || zoom !== 1 || getSelection()?.toString()) return;
 const dx = event.changedTouches[0].clientX - touch.x, dy = event.changedTouches[0].clientY - touch.y;
 if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)*2 && Date.now()-touch.time < 650) go(page+(dx < 0 ? 1 : -1)); touch = null;
},{passive:true});
addEventListener('storage',event => { if (event.key === 'galata:reader-theme') setTheme(event.newValue); });
if (!managementReader && parent === window && navigator.onLine) { const script = document.createElement('script'); script.defer = true; script.src = 'https://log.parzi.dev/__parzi/auto.js?ref=galata'; document.head.append(script); }
void offlineReady().catch(() => {});
void route();
