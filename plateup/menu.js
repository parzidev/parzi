(() => {
  const $ = id => document.getElementById(id);
  const dishes = window.PLATEUP_DISHES;
  const categories = ['Tümü','Ana yemekler','Başlangıçlar','Yan yemekler','Tatlılar','İçecekler'];
  const reports = {
    taco:'Aşçı, tepside kalan sade tacolara peynir ekleyebiliyor. Garson da müşteri büfeye yürürken tepsiyi önünden almıyor.',
    pizza:'Aşçı hamuru hazırlayıp pizzayı fırına veriyor. Pişince çıkarıp tezgâha bırakıyor.',
    coffee:'Kahveciyi aşçı ve garsonla denedim. Fincanların hazırlanması ve masaya götürülmesi çalışıyor. Diğer kahve çeşitlerini denemeye devam ediyorum.',
    ice:'İki top çikolata, bir top çilek. Botun hem aromayı hem de top sayısını takip etmesi gerekecek.',
    cracker:'Yılbaşı menüsünde başlangıç olarak masaya bırakılan küçük bir parti hediyesi.'
  };
  const first = ['taco','pizza','steak','burger','coffee','ice','sandwich','fish','salad','breakfast','dumplings','fajitas'];
  const rank = dish => first.includes(dish.id) ? first.indexOf(dish.id) : first.length;
  const menu = [...dishes].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'tr'));
  const normalize = value => value.toLocaleLowerCase('tr').replaceAll('ı','i').normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const index = new Map(menu.map(d => [d.id, normalize([d.name,d.en,d.ingredients,...d.variants,d.id].join(' '))]));
  const media = matchMedia('(max-width:860px)');
  const size = () => media.matches ? 8 : 12;
  let chosen = menu[0], category = categories[0], page = 0, matches = menu;
  function sprite(id) {
    return '<svg aria-hidden="true" viewBox="0 0 32 24" shape-rendering="crispEdges">' + window.MEALS[id] + '</svg>';
  }
  function show(dish) {
    chosen = dish;
    $('ticket').hidden = !dish;
    $('tray').innerHTML = dish ? sprite(dish.id) : '';
    if (!dish) { $('ticket').replaceChildren(); return; }
    for (const button of $('items').children)
      button.setAttribute('aria-pressed', String(button.dataset.id === dish.id));
    const note = reports[dish.id];
    const caption = '<div class="caption"><span>' + dish.category + '</span><span>#' +
      String(menu.indexOf(dish)+1).padStart(2,'0') + '</span></div>';
    const ingredients = dish.ingredients ? '<p>' + dish.ingredients + '</p>' : '';
    const variants = dish.variants.length ? '<p class="extras"><b>Seçenekler</b><br>' + dish.variants.join(' · ') + '</p>' : '';
    $('ticket').innerHTML = caption + sprite(dish.id) + '<h3>' + dish.name + '</h3>' + ingredients +
      variants + (note ? '<p class="report">' + note + '</p>' : '') +
      (window.PLATEUP_DECISIONS?.some(g => (window.plateupDishKey?.(g.key) || g.key) === dish.id) ? '<p><button class="graph-link" data-graph="' + dish.id + '">Bot kararlarını gör ↗</button></p>' : '');
    const graph = $('ticket').querySelector('[data-graph]');
    if (graph) graph.onclick = () => window.selectPlateupDecision?.(graph.dataset.graph);
  }
  function render(keep = false) {
    const pages = Math.ceil(matches.length / size());
    page = Math.min(Math.max(0,pages-1),Math.max(page,0));
    const start = page * size();
    const visible = matches.slice(start,start + size());
    $('items').replaceChildren();
    for (const dish of visible) {
      const button = document.createElement('button');
      button.dataset.id = dish.id;
      button.setAttribute('aria-controls','ticket');
      button.innerHTML = sprite(dish.id) + '<span>' + dish.name + '</span>';
      button.onclick = () => show(dish);
      $('items').append(button);
    }
    $('none').hidden = !!visible.length;
    $('paging').hidden = pages < 2;
    $('page').textContent = (page+1) + ' / ' + pages;
    $('count').textContent = visible.length ? (start+1) + '–' + (start+visible.length) + ' / ' + matches.length : '';
    $('previous').disabled = page === 0;
    $('next').disabled = page >= pages - 1;
    show(keep && visible.includes(chosen) ? chosen : visible[0]);
  }
  function search() {
    const words = normalize($('query').value).split(' ');
    matches = menu.filter(d => (category === categories[0] || category === d.category) &&
      words.every(word=>index.get(d.id).includes(word)));
    for (const button of $('categories').children)
      button.setAttribute('aria-pressed', String(button.textContent === category));
    page = 0;
    render();
  }
  for (const label of categories) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => { category = label; search(); };
    $('categories').append(button);
  }
  $('query').oninput = search;
  $('clear').onclick = () => { category = categories[0]; $('query').value = ''; search(); $('query').focus(); };
  $('previous').onclick = () => { page--; render(); };
  $('next').onclick = () => { page++; render(); };
  media.addEventListener('change', () => { page = Math.floor(matches.indexOf(chosen) / size()); render(true); });
  search();

  const jobs = [
    ['Bulaşıkçı','Kirli tabakları toplar, yıkar ve temizleri rafa dizer.', '1.5%'],
    ['Aşçı','Mutfakta kalır. Hazır tepsileri servis tezgâhına veya büfeye bırakır.', '27.2%'],
    ['Garson','Sipariş alır, yemeği masaya götürür ve kalan tepsileri toplar.', '59%'],
    ['Komi','Paspasla salondaki yerleri siler. Mutfağa girmez.', '92%']
  ];
  $('team').innerHTML = jobs.map(([name,text,x])=>'<div class="job"><img src="./kitchen.svg" alt="" style="--x:' +
    x + '"><p><b>' + name + '</b>' + text + '</p></div>').join('');
  const keys = ['Harita, ekip ve tarifler','Ayarları yeniden yükle','Çıkış tezgâhının ürününü seç',
    'Tezgâh işaretlerini temizle','Servis tezgâhını işaretle','Çalışma tezgâhını işaretle',
    'Bot ekle','Botları başlat veya durdur','Mutfağın o anki durumunu kaydet'];
  $('keys').innerHTML = keys.map((text,i)=>'<dt>F' + (i+1) + '</dt><dd>' + text + '</dd>').join('');
  function openDialog(id, job) {
    const dialog = $(id);
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    Array.from($('team').children).forEach((row,i)=>row.classList.toggle('active',String(i)===job));
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const button of document.querySelectorAll('[data-dialog]'))
    button.onclick = () => openDialog(button.dataset.dialog, button.dataset.job);
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.onclick = event => {
      const r = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
    };
  }
  const anchors = {kurulum:'help',tuslar:'help',plan:'notes',notlar:'notes',roller:'crew'};
  function checkHash() { const id = anchors[location.hash.slice(1)]; if (id) openDialog(id); }
  window.addEventListener('hashchange',checkHash);
  checkHash();
})();
