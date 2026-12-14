(() => {
  'use strict';
  const data = window.SHOWROOM;
  if (!data) return;
  const labels = {head:'Baş', face:'Yüz', body:'Gövde', back:'Sırt', hands:'Eller', held:'Elde', feet:'Ayaklar', charm:'Aksesuar'};
  const displayOrder = ['head', 'face', 'body', 'back', 'hands', 'held', 'feet', 'charm'];
  let hero = data.heroes.find(h => h.name === 'Mutant') || data.heroes[0];
  const outfit = {};
  [45, 49, 2].forEach(id => { const item = data.items.find(entry => Number(entry.id) === id); if (item) outfit[item.slot] = item; });
  const heroes = document.getElementById('heroes');
  const slots = document.getElementById('slots');
  const preview = document.getElementById('preview');
  const compactPreview = document.getElementById('compact-preview');
  const compactArt = document.getElementById('compact-art');

  function renderHeroes() {
    heroes.replaceChildren();
    data.heroes.forEach(entry => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'hero';
      button.setAttribute('aria-label', entry.name);
      button.setAttribute('aria-pressed', String(entry.id === hero.id));
      button.title = entry.name;
      const image = document.createElement('img'); image.src = entry.icon; image.alt = ''; image.loading = 'lazy';
      button.append(image);
      button.addEventListener('click', () => { hero = entry; renderHeroes(); renderPreview(); heroes.querySelector('[aria-pressed="true"]')?.focus(); });
      heroes.append(button);
    });
    document.getElementById('hero-name').textContent = hero.name;
    document.getElementById('compact-name').textContent = hero.name;
    document.getElementById('hero-number').textContent = String(data.heroes.indexOf(hero) + 1).padStart(2, '0') + ' / ' + data.heroes.length;
  }
  function renderSlots() {
    slots.replaceChildren();
    displayOrder.forEach(slot => {
      const section = document.createElement('section'); section.className = 'slot';
      const heading = document.createElement('div'); heading.className = 'slot-heading';
      const title = document.createElement('h3'); title.textContent = labels[slot];
      const selected = document.createElement('p'); selected.textContent = outfit[slot] ? outfit[slot].name : 'Boş';
      heading.append(title, selected); section.append(heading);
      const list = document.createElement('div'); list.className = 'items';
      data.items.filter(item => item.slot === slot).forEach(item => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'item'; button.dataset.itemId = item.id;
        button.setAttribute('aria-pressed', String(outfit[slot]?.id === item.id));
        if (item.desc) button.title = item.desc;
        const image = document.createElement('img'); image.src = item.icon; image.alt = ''; image.loading = 'lazy';
        const name = document.createElement('span'); name.textContent = item.name;
        button.append(image, name);
        button.addEventListener('click', () => { if (outfit[slot]?.id === item.id) delete outfit[slot]; else outfit[slot] = item; renderSlots(); renderPreview(); slots.querySelector(`[data-item-id="${item.id}"]`)?.focus(); });
        list.append(button);
      });
      section.append(list); slots.append(section);
    });
  }
  function renderPreview() {
    preview.replaceChildren();
    compactArt.replaceChildren();
    preview.setAttribute('aria-label', `${hero.name}: ${Object.values(outfit).map(item => item.name).join(', ') || 'eşya yok'}`);
    const layers = [];
    if (outfit.back) layers.push(outfit.back.key + '__back');
    layers.push(outfit.head ? outfit.head.key : 'base');
    const order = outfit.held?.key === 'item_29' ? data.shieldOrder : data.order;
    order.forEach(slot => {
      if (slot === 'hands' && hero.id === 6 && outfit.held) {
        layers.push('grip_' + (outfit.hands?.key || 'bare'));
        return;
      }
      if (!outfit[slot] || slot === 'head') return;
      layers.push(outfit[slot].key + (slot === 'back' ? '__front' : ''));
    });
    layers.forEach(file => {
      const image = document.createElement('img'); image.src = `media/showroom/${hero.id}/${file}.webp?v=20261214fit2`; image.alt = ''; image.draggable = false; preview.append(image); compactArt.append(image.cloneNode());
    });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { compactPreview.hidden = entry.isIntersecting || entry.boundingClientRect.top > 0; }, { threshold: 0 }).observe(document.querySelector('.stage'));
  }
  document.getElementById('reset').addEventListener('click', () => { Object.keys(outfit).forEach(slot => delete outfit[slot]); renderSlots(); renderPreview(); });
  renderHeroes(); renderSlots(); renderPreview();
})();
