import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const THREE = createRequire(import.meta.url)('../boxinbox/three.r124.min.js');
const script = name => readFile(new URL('../js/galata-' + name + '.js', import.meta.url), 'utf8');
const window = {};
vm.runInNewContext(await script('catalog'), {window});
const catalog = window.GalataCatalog;
const extra = {id:28, title:'New book', tr:'Yeni kitap', author:'Yazar', lang:'tr'};

test('the fourteen window books retain both titles, quotes and available archive records', () => {
  assert.deepEqual(Array.from(catalog.slice(0,14), b => b.id), Array.from({length:14}, (_,i) => i+1));
  assert(catalog.every(b => b.tr && b.title && b.quote && b.author));
  assert.equal(catalog[0].tr, 'Beyaz Geceler');
  assert.equal(catalog[0].title, 'White Nights');
  assert(catalog.every(b => b.lang !== 'tr' && b.cover && b.coverRatio > 0 && b.coverRatio < 1));
  assert.equal(catalog.filter(b => b.archiveTr).length, 4);
  assert.equal(catalog.find(b => b.id===11).adaptation, 'Graphic novel');
  assert.equal(catalog.filter(b => b.lending).length, 9);
});

test('the new shelves keep the supplied order, English passages and local edition covers', async () => {
  const additions = catalog.slice(14);
  assert.deepEqual(Array.from(additions,b=>b.id),Array.from({length:13},(_,i)=>i+15));
  assert.deepEqual(Array.from(additions,b=>b.title),[
    'Asya','The Tartar Steppe','The Loiterer','The Sorrows of Young Werther','Hunger','Oblomov',
    'Understanding Human Nature','Games People Play','Love’s Executioner','Nonviolent Communication',
    'Feeling Good Together','Digital Fortress','11/22/63'
  ]);
  assert.equal(additions[2].tr,'Aylak Adam');
  assert.equal(additions[2].quote,"I think a person's name is the least relevant thing about them.");
  assert.equal(additions[4].quote,'…had already forgotten the very look of happiness.');
  for (const book of additions) {
    const cover = await readFile(new URL('../'+book.cover,import.meta.url));
    assert.equal(cover.readUInt16BE(0),0xffd8,book.title);
  }
});

test('each volume, including a server addition, has boards, a spine, pages and disposable textures', async () => {
  const context = new Proxy({measureText: text => ({width:text.length*16})}, {get:(o,k) => o[k] ?? (()=>{})});
  const document = {createElement:() => ({getContext:() => context})};
  const view = {};
  vm.runInNewContext(await script('bindings'), {window:view, THREE, document});
  for (const book of [...catalog,extra]) {
    const model = view.GalataBindings.create(book);
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    assert(size.y > size.x && size.x > size.z && size.z > .25,book.title);
    const maps = new Set(model.children.map(m => m.material.map).filter(Boolean));
    assert.equal(maps.size,3);
    model.updateMatrixWorld(true);
    const fromBack = new THREE.Raycaster(new THREE.Vector3(0,0,-4),new THREE.Vector3(0,0,1));
    const back = fromBack.intersectObjects(model.children)[0].object;
    assert.equal(back.geometry.type,'BoxGeometry',book.title);
    assert.equal(back.material.map,null,book.title);
    let released = 0;
    maps.forEach(map => map.addEventListener('dispose', () => released++));
    view.GalataBindings.dispose(model);
    assert.equal(released,maps.size);
  }
});

test('a direct link to a new server book opens the matching edition without altering the window catalog', async () => {
  const nodes = new Map(), listeners = {};
  function element() {
    return {children:[],style:{setProperty(){}},setAttribute(){},focus(){},addEventListener(){},
      append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},
      querySelector(key){if (!nodes.has(key)) nodes.set(key,element()); return nodes.get(key);},
      showModal(){this.open=true;}};
  }
  const dialog = element(), document = {body:element(), createElement:type => type==='dialog' ? dialog : element()};
  const host = {GalataCatalog:catalog,GalataBindings:{jacket:element},addEventListener:(key,fn)=>listeners[key]=fn};
  const files = ['28-tr.pdf','11-tr.pdf','11-tr-comic.pdf','15-en.pdf','15-en-alt.pdf','02-en.pdf','01-tr.pdf','01-en.pdf'].map(name => ({type:'file',name,size:1000}));
  files.push({type:'file',name:'09-en.pdf',size:0},{type:'directory',name:'09-tr.pdf',size:1000});
  const fetch = async url => ({ok:true,json:async () => url.endsWith('catalog.json')
    ? [extra,extra,{...extra,id:1},{...extra,id:15},{...extra,id:27},{...extra,id:1000}] : files});
  const location = {hash:''};
  vm.runInNewContext(await script('library'), {window:host,document,location,fetch,AbortController,localStorage:{getItem:()=>'24'},
    matchMedia:()=>({matches:true}), ResizeObserver:class {observe(){}},cancelAnimationFrame(){}});
  location.hash='#library/28';
  await listeners.hashchange();
  assert.equal(nodes.get('#binding-title').textContent,extra.title);
  assert.equal(nodes.get('.leaf-no').textContent,'28 / 28');
  assert.equal(catalog.length,27);
  location.hash='#library/shelf';
  await listeners.hashchange();
  const headings = nodes.get('.shelves').children.filter(el=>el.className!=='binding');
  assert.deepEqual(headings.map(el=>el.textContent),[
    'Literature','Psychology & Communication','Favorite Novels','More Books'
  ]);
  location.hash='#library/28';
  await listeners.hashchange();
  const rows = () => nodes.get('.editions').children.map(row => row.children.map(el => el.textContent));
  assert.deepEqual(rows(),[['Turkish','Read']]);
  for (const [id,expected] of [
    ['09',[]], ['03',[]], ['02',[['English','Read']]], ['01',[['Turkish','Read'],['English','Read']]],
    ['11',[['Turkish','Read'],['Turkish · Graphic novel','Read']]],
    ['15',[['English','Read'],['English · Alternate edition','Read']]], ['27',[]], ['28',[['Turkish','Read']]]
  ]) {
    location.hash='#library/'+id;
    await listeners.hashchange();
    assert.deepEqual(rows(),expected,id);
    if (Number(id) <= catalog.length) {
      assert.equal(nodes.get('#binding-title').textContent,catalog[Number(id)-1].title);
      assert.equal(nodes.get('blockquote').textContent,catalog[Number(id)-1].quote);
    }
  }
  const read = nodes.get('.editions').children[0].children[1];
  assert.equal(read.textContent,'Read');
  read.onclick();
  assert.equal(nodes.get('.reading').children[0].src,'library/reader.html#id=28&lang=tr');
});

test('round stacks face the camera, admit door clicks and grow from the server catalog', async () => {
  const gradient = {addColorStop(){}};
  const ctx = new Proxy({measureText: t => ({width:t.length*16}),
    createRadialGradient:()=>gradient,createLinearGradient:()=>gradient}, {get:(target,key)=>target[key] ?? (()=>{})});
  const document = {createElement:()=>({getContext:()=>ctx})};
  const host = {GalataCatalog:catalog};
  for (const file of ['bindings','stacks']) vm.runInNewContext(await script(file),{window:host,document,THREE});
  const room = new THREE.Group(), stacks = host.createGalataStacks(THREE, room);
  stacks.setInside(true);
  const camera = new THREE.Vector3(0,1.55,0);
  function hit(point) {
    const ray = new THREE.Raycaster(camera,point.clone().sub(camera).normalize());
    const visible = [];
    room.traverseVisible(item => { if (item.isMesh && item.material.opacity >= .25) visible.push(item); });
    let object = ray.intersectObjects(visible,false)[0]?.object;
    while (object && !(object.userData.bookId || object.userData.libraryDoor)) object = object.parent;
    return object?.userData;
  }
  function checkBooks(count) {
    room.updateMatrixWorld(true);
    const ids = new Set();
    room.traverseVisible(item => {
      if (!item.userData.bookId) return;
      const point = new THREE.Box3().setFromObject(item).getCenter(new THREE.Vector3());
      assert.equal(hit(point)?.bookId,item.userData.bookId,item.name);
      ids.add(item.userData.bookId);
    });
    assert.equal(ids.size,count);
    assert.equal(hit(new THREE.Vector3(0,1.4,4.14))?.libraryDoor,true);
  }
  checkBooks(catalog.length);
  const sections = new Map();
  room.traverseVisible(item => {
    if (!item.userData.bookId) return;
    const book = catalog[item.userData.bookId - 1];
    const angle = Math.atan2(item.position.x,-item.position.z);
    const bay = Math.abs(angle) < .43 ? 'center' : angle < 0 ? 'left' : 'right';
    if (!sections.has(bay)) sections.set(bay,[]);
    sections.get(bay).push(book.id);
    assert.equal(book.section,{center:'Literature',left:'Psychology & Communication',right:'Favorite Novels'}[bay]);
  });
  assert.deepEqual(sections.get('center'),Array.from({length:20},(_,i)=>i+1));
  assert.deepEqual(sections.get('left'),[21,22,23,24,25]);
  assert.deepEqual(sections.get('right'),[26,27]);
  const enlarged = [...catalog, ...Array.from({length: 99-catalog.length},(_,i)=>({...extra,id:catalog.length+1+i}))];
  const result = stacks.setLibraryBooks(enlarged);
  assert.equal(result.placed,enlarged.length);
  assert.equal(result.overflow.length,0);
  checkBooks(result.placed);
  stacks.setLibraryBooks(catalog);
  checkBooks(catalog.length);
  stacks.setInside(false);
  assert.equal(hit(new THREE.Vector3(0,1.4,4.14)),undefined);
});
