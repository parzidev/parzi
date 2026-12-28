(() => {
  'use strict';
  const books = [...window.GalataCatalog];
  const builtInCount = books.length;
  const pad = id => String(id).padStart(2, '0');
  const base = 'https://archive.parzi.dev/public/';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.createElement('dialog');
  dialog.id = 'galata-library';
  dialog.lang = 'en';
  dialog.setAttribute('aria-label', 'Galata Library');
  dialog.innerHTML = `
    <header class="shelf-head">
      <button class="return"><span aria-hidden="true">←</span> <span>Back to tower</span></button>
      <button class="floors" hidden>Floors</button>
      <button class="saved" title="Offline books"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2h10v16l-5-4-5 4Z"/></svg>Saved</button>
    </header>
    <section class="stacks" aria-labelledby="shelf-title">
      <h1 id="shelf-title">Library</h1>
      <div class="shelves"></div>
      <p class="caption" aria-live="polite"></p>
    </section>
    <section class="volume" hidden aria-labelledby="binding-title">
      <div class="examine">
        <div class="turntable" tabindex="0" role="group" aria-label="Rotate book" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"></div>
        <button class="spin" aria-label="Rotate book 360 degrees">
          <svg viewBox="0 0 34 20" aria-hidden="true"><path d="M13 15C6 15 2 13 2 10c0-3 6-5 15-5s15 2 15 5c0 2-3 4-8 5M9 11l4 4-5 3"/></svg>360°
        </button>
      </div>
      <div class="entry">
        <div class="leaf-nav"><button class="previous" aria-label="Previous book">←</button><span class="leaf-no"></span><button class="next" aria-label="Next book">→</button></div>
        <h2 id="binding-title" tabindex="-1"></h2>
        <p class="writer"></p>
        <blockquote></blockquote>
        <div class="editions"></div>
        <p class="edition-status" role="status"></p>
      </div>
    </section>
    <div class="reading" hidden></div>
    <p class="library-error" role="alert" hidden></p>`;
  document.body.append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const stage = $('.turntable');
  const shelf = $('.shelves');
  const reader = $('.reading');
  const caption = $('.caption');
  const button = (label, fn) => {
    const el = document.createElement('button');
    el.textContent = label;
    el.onclick = fn;
    return el;
  };
  let current = null, lastFocus = null, originButton, frame;
  let bindings, files, request, pageId = 0, catalogRequest;
  let fromIndex = false;
  let renderer, camera, model, scene, animation, dragging;
  let yaw = -.38, pitch = -.1;
  const coverById = new Map();

  function getBindings() {
    if (window.GalataBindings) return Promise.resolve();
    if (!bindings) bindings = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/galata-bindings.js';
      script.onload = resolve;
      script.onerror = () => { bindings = null; reject(new Error('Could not load covers.')); };
      document.head.appendChild(script);
    });
    return bindings;
  }

  function displayCover(el, book) {
    const cover = window.GalataBindings.jacket(book);
    cover.setAttribute('aria-hidden','true');
    el.append(cover);
  }
  const coverObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    for (const entry of entries) {
      const el = entry.target;
      const book = books.find(b => coverById.get(b.id) === el);
      if (entry.isIntersecting && book && !el.childElementCount) displayCover(el,book);
      else if (!entry.isIntersecting && el.childElementCount) el.replaceChildren();
    }
  }, {root:dialog,rootMargin:'400px 0px'});
  function buildShelf() {
    if (coverById.size === books.length) return;
    let section;
    for (const book of books) {
      if (section !== book.section) {
        section = book.section;
        const heading = document.createElement('h2');
        heading.textContent = section;
        shelf.append(heading);
      }
      const el = button('', () => navigate(book.id));
      el.className = 'binding';
      el.setAttribute('aria-label', book.title + ' — ' + book.author);
      if (book.id > 14 && coverObserver) coverObserver.observe(el);
      else displayCover(el, book);
      el.style.setProperty('--cover-ratio', book.coverRatio || 1.95 / 3);
      el.style.setProperty('--ratio', 1);
      el.onfocus = el.onpointerenter = () => { caption.textContent = book.title + '  ·  ' + book.author; };
      el.onblur = el.onpointerleave = () => { caption.textContent = ''; };
      shelf.append(el);
      coverById.set(book.id, el);
    }
  }

  function indexEditions() {
    request?.abort();
    request = new AbortController();
    const signal = request.signal;
    files = null;
    fetch(base, { credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store', signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const rows = await response.json();
        if (!signal.aborted) files = new Set(rows.filter(row => row.type==='file' && row.size>0).map(row => row.name));
      }).catch(() => { if (!signal.aborted) files = false; })
      .finally(() => { if (!signal.aborted && current) editions(); });
    return loadCatalog();
  }
  function loadCatalog() {
    if (catalogRequest) return catalogRequest;
    catalogRequest = fetch(base+'catalog.json', {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
      .then(response => { if (!response.ok) throw new Error(); return response.json(); }).then(rows => {
        if (!Array.isArray(rows)) return;
        const extra = new Map();
        const str = value => typeof value === 'string' ? value.trim().slice(0,150) : '';
        for (const row of rows) {
          if (!Number.isInteger(row?.id) || row.id <= builtInCount || row.id > 999 || extra.has(row.id)) continue;
          if (!(str(row.en) || str(row.title)) || !str(row.author)) continue;
          extra.set(row.id,{id:row.id, title:str(row.en) || str(row.title), tr:str(row.tr) || str(row.title),
            author:str(row.author), quote:str(row.quote), lang:row.lang === 'tr' ? 'tr' : 'en',
            section:'More Books'});
        }
        const next = [...extra.values()];
        if (JSON.stringify(books.slice(builtInCount)) !== JSON.stringify(next)) {
          books.splice(builtInCount, books.length - builtInCount, ...next);
          coverObserver?.disconnect();
          coverById.clear();
          shelf.replaceChildren();
          window.GalataTower?.setLibraryBooks(books);
        }
        if (dialog.open && !current && window.GalataBindings) buildShelf();
        if (current && books.some(b => b.id === current.id)) {
          current = books.find(b => b.id === current.id);
          updateNumber();
        }
      }).catch(() => { /* The last readable catalog remains available offline. */ })
      .finally(() => { catalogRequest = null; });
    return catalogRequest;
  }
  function editions() {
    const list = $('.editions');
    list.replaceChildren();
    for (const [lang, label] of [
      ['tr','Turkish'], ['tr-comic','Turkish · Graphic novel'],
      ['en','English'], ['en-alt','English · Alternate edition']
    ]) {
      if (!files || !files.has(pad(current.id) + '-' + lang + '.pdf')) continue;
      const row = document.createElement('div');
      const name = document.createElement('span');
      name.textContent = label;
      const read = button('Read', () => openReader(lang));
      read.setAttribute('aria-label', name.textContent + ' · Read');
      row.append(name, read);
      list.append(row);
    }
    $('.edition-status').textContent = files === false ? 'Could not reach the server.' : '';
  }

  function openReader(lang) {
    if (frame) return;
    originButton = document.activeElement;
    frame = document.createElement('iframe');
    frame.title = 'PDF reader';
    frame.referrerPolicy = 'no-referrer';
    frame.src = 'library/reader.html' + (lang ? '#id=' + pad(current.id) + '&lang=' + lang : '');
    reader.hidden = false;
    for (const el of dialog.children) if (el !== reader) el.inert = true;
    reader.append(frame);
    frame.focus();
  }
  function closeReader() {
    if (!frame) return;
    frame.remove(); frame = null; reader.hidden = true;
    for (const el of dialog.children) el.inert = false;
    (originButton?.isConnected ? originButton : $('.return')).focus({preventScroll:true});
  }
  window.addEventListener('message', e => {
    if (e.origin === location.origin && frame && e.source === frame.contentWindow && e.data?.type === 'galata:close-reader') closeReader();
  });

  function initScene() {
    if (renderer) return;
    const T = window.THREE;
    renderer = new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,2));
    renderer.outputEncoding = T.sRGBEncoding;
    camera = new T.PerspectiveCamera(32,1,.1,60);
    scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff,0xc8c2b8,1));
    const key = new T.DirectionalLight(0xffffff,.85);
    key.position.set(-3,5,5); scene.add(key);
    const fill = new T.DirectionalLight(0xffffff,.45);
    fill.position.set(4,1,-5); scene.add(fill);
  }
  function render() {
    if (!model) return;
    model.rotation.set(pitch,yaw,0,'YXZ');
    renderer.render(scene,camera);
  }
  function resize() {
    if (!model || !stage.clientWidth || !stage.clientHeight) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    camera.aspect = w / h;
    camera.position.z = Math.max(6.62,(Math.max(3, model.userData.width) * 1.6)/camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    render();
  }
  new ResizeObserver(resize).observe(stage);
  function release() {
    cancelAnimationFrame(animation);
    dragging = null;
    if (model) {
      scene.remove(model);
      window.GalataBindings.dispose(model);
      model = null;
    }
    stage.replaceChildren();
  }
  function rotateBy(angle, duration = 680) {
    if (!model) return;
    cancelAnimationFrame(animation);
    const start = performance.now(), from = yaw;
    function step(now) {
      const t = reduced.matches ? 1 : Math.min(1,(now-start)/duration);
      yaw = from + angle*(.5-.5*Math.cos(t*Math.PI));
      render();
      if (t<1) animation = requestAnimationFrame(step);
    }
    animation = requestAnimationFrame(step);
  }
  function inspect(book) {
    release();
    try {
      initScene();
      model = window.GalataBindings.create(book, { onLoad: loaded => { if (model === loaded) render(); } });
      scene.add(model);
      renderer.domElement.className = 'cover-model';
      stage.append(renderer.domElement);
      yaw = reduced.matches ? -.38 : -1.1; pitch = .09;
      resize();
      if (!reduced.matches) rotateBy(.72,570);
      $('.spin').hidden = false;
    } catch {
      release();
      stage.append(window.GalataBindings.jacket(book));
      $('.spin').hidden = true;
    }
  }
  stage.onpointerdown = e => {
    if (!model || e.button !== 0 || dragging) return;
    cancelAnimationFrame(animation);
    stage.setPointerCapture(e.pointerId);
    dragging = { id:e.pointerId,x:e.clientX,y:e.clientY };
  };
  stage.onpointermove = e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    yaw += (e.clientX-dragging.x) * Math.PI*2 / stage.clientWidth;
    pitch = Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-dragging.y)*.012));
    dragging.x = e.clientX; dragging.y = e.clientY;
    render();
  };
  stage.onlostpointercapture = () => { dragging = null; };
  stage.onkeydown = e => {
    if (!model || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    cancelAnimationFrame(animation);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') yaw += e.key === 'ArrowRight' ? .35 : -.35;
    else pitch = Math.max(-1.4,Math.min(1.4,pitch + (e.key === 'ArrowUp' ? -.2 : .2)));
    render();
  };
  $('.spin').onclick = () => rotateBy(reduced.matches ? Math.PI/2 : Math.PI*2,1650);

  function updateNumber() {
    $('.leaf-no').textContent = pad(books.indexOf(current)+1) + ' / ' + books.length;
  }
  function show(id) {
    const previous = current;
    current = books.find(book => book.id === id);
    $('.stacks').hidden = !!current;
    $('.volume').hidden = !current;
    const touring = window.GalataTower?.touring();
    $('.floors').hidden = !!current || !window.GalataTower || touring;
    $('.return span:last-child').textContent = current && fromIndex ? 'Back to books'
      : window.GalataTower?.inLibrary() ? 'Back to shelves' : touring ? 'Back to floors' : 'Back to tower';
    if (current) {
      updateNumber();
      $('#binding-title').textContent = current.title;
      $('.writer').textContent = current.author;
      $('blockquote').hidden = !current.quote;
      $('blockquote').textContent = current.quote;
      $('blockquote').lang = current.lang || 'en';
      editions();
      inspect(current);
      $('#binding-title').focus({preventScroll:true});
      dialog.scrollTop = 0;
    } else {
      release();
      buildShelf();
      if (previous) coverById.get(previous.id)?.focus();
      else $('.return').focus({preventScroll:true});
    }
  }
  async function route() {
    const match = /^#library(?:\/(shelf|\d{1,3}))?$/.exec(location.hash);
    const token = ++pageId;
    closeReader();
    const tower = window.GalataTower;
    const room = location.hash === '#library';
    if (!match || room) {
      if (dialog.open) {
        request?.abort();
        release();
        dialog.close();
        tower?.pauseLibrary(false);
        lastFocus?.focus?.({preventScroll:true});
        current = null;
      }
      fromIndex = false;
      if (room || location.hash === '#floors') {
        const entering = tower && !tower.touring();
        if (tower?.showFloors(room)) {
          if (entering && books.length > builtInCount) tower.setLibraryBooks(books);
          return;
        }
      } else if (tower?.touring()) tower.exitTour();
      if (!room) return;
      // The flat shelf is still usable when WebGL cannot open the room.
    }
    if (!dialog.open) {
      lastFocus = document.activeElement;
      tower?.pauseLibrary(true);
      dialog.showModal();
      dialog.catalogReady = indexEditions();
    }
    $('.library-error').hidden = true;
    try {
      await getBindings();
      const id = Number(match[1]);
      if (id > builtInCount) await dialog.catalogReady;
      if (pageId !== token) return;
      if (!id) fromIndex = true;
      show(id);
    } catch {
      $('.library-error').textContent = 'Could not load the library. Try again.';
      $('.library-error').hidden = false;
    }
  }
  function navigate(id) {
    const hash = id ? '#library/' + pad(id) : '#library/shelf';
    if (location.hash === hash) route();
    else location.hash = hash;
  }
  function back() {
    if (frame) return closeReader();
    const destination = current && fromIndex ? '#library/shelf'
      : window.GalataTower?.inLibrary() ? '#library'
      : window.GalataTower?.touring() ? '#floors' : location.pathname + location.search;
    history.replaceState(null, '', destination);
    route();
  }
  $('.return').onclick = back;
  $('.floors').onclick = () => { location.hash = '#floors'; };
  $('.saved').onclick = () => openReader();
  $('.previous').onclick = () => navigate(books[(books.indexOf(current)+books.length-1) % books.length].id);
  $('.next').onclick = () => navigate(books[(books.indexOf(current)+1) % books.length].id);
  dialog.addEventListener('cancel', e => { e.preventDefault(); back(); });
  window.addEventListener('hashchange',route);
  window.GalataLibrary = {open:navigate,loadCatalog};
  if (location.hash.startsWith('#library') || location.hash === '#floors') route();
})();
