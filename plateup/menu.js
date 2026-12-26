(() => {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const stored = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };
  let language =
    stored('plateup-language') || (navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en');
  if (!['tr', 'en'].includes(language)) language = 'tr';
  const copy = {
    tr: {
      switchLanguage: 'İngilizceye geç',
      theme: 'Görünümü değiştir',
      search: 'Menüde ara',
      prev: 'Önceki sayfa',
      next: 'Sonraki sayfa',
      close: 'Kapat',
      options: 'Seçenekler',
      decision: 'Bot kararlarını gör',
      description: "PlateUp! için Parzi's Friend botları, tarifler ve geliştirme notları.",
      shareAlt: "Parzi's Friend tabelalı dükkân, dört çalışan ve taco panosu",
      categories: ['Tümü', 'Ana yemekler', 'Başlangıçlar', 'Yan yemekler', 'Tatlılar', 'İçecekler'],
      reports: {
        taco: 'Aşçı sade tacolara peynir ekleyebilir. Garson müşteri büfeye yürürken tepsiyi almaz.',
        pizza: 'Aşçı hamuru hazırlayıp pizzayı fırına verir. Pişince çıkarıp tezgâha bırakır.',
        coffee:
          'Kahveci aşçı ve garsonla denendi. Fincan hazırlama ve servis çalışıyor. Diğer kahve çeşitleri deneniyor.',
        ice: 'Botun aromayı ve top sayısını takip etmesi gerekiyor.',
        cracker: 'Yılbaşı menüsünde başlangıç olarak masaya bırakılan küçük bir parti hediyesi.',
      },
      jobs: [
        ['Bulaşıkçı', 'Kirli tabakları toplar, yıkar ve temizleri rafa dizer.'],
        ['Aşçı', 'Mutfakta kalır; hazır yemekleri servis tezgâhına veya büfeye bırakır.'],
        ['Garson', 'Sipariş alır, yemekleri götürür ve kalan tepsileri toplar.'],
        ['Komi', 'Salondaki yerleri siler; mutfağa girmez.'],
      ],
      keys: [
        'Harita, ekip ve tarifler',
        'Ayarları yeniden yükle',
        'Çıkış tezgâhının ürününü seç',
        'Tezgâh işaretlerini temizle',
        'Servis tezgâhını işaretle',
        'Çalışma tezgâhını işaretle',
        'Bot ekle',
        'Botları başlat veya durdur',
        'Mutfağın o anki durumunu kaydet',
        'Eğitim panelinin görünümünü değiştir',
      ],
    },
    en: {
      switchLanguage: 'Switch to Turkish',
      theme: 'Change appearance',
      search: 'Search menu',
      prev: 'Previous page',
      next: 'Next page',
      close: 'Close',
      options: 'Options',
      decision: 'View bot decisions',
      description: "The Parzi's Friend mod for PlateUp! with recipes, bot decisions and release notes.",
      shareAlt: "Shop with a Parzi's Friend sign, four staff members and a taco board",
      categories: ['All', 'Mains', 'Starters', 'Sides', 'Desserts', 'Drinks'],
      reports: {
        taco: 'The cook can add cheese to plain tacos. The waiter leaves the tray in place while a customer approaches the buffet.',
        pizza: 'The cook prepares the dough, bakes the pizza and places it on the counter.',
        coffee:
          'The coffee shop was tested with a cook and waiter. Preparing and serving cups works. Other coffee types are still being tested.',
        ice: 'The bot needs to track both flavours and scoop counts.',
        cracker: 'A small party favour placed on the table as a Christmas menu starter.',
      },
      jobs: [
        ['Dishwasher', 'Collects and washes dirty dishes and stacks clean plates.'],
        ['Cook', 'Stays in the kitchen and places finished food on the serving counter or buffet.'],
        ['Waiter', 'Takes orders, serves food and clears remaining trays.'],
        ['Cleaner', 'Mops the dining room and stays out of the kitchen.'],
      ],
      keys: [
        'Map, crew and recipes',
        'Reload settings',
        'Choose output counter item',
        'Clear counter marks',
        'Mark serving counter',
        'Mark work counter',
        'Add bot',
        'Start or stop bots',
        'Record current kitchen state',
        'Cycle training panel views',
      ],
    },
  };
  let t = copy[language];
  const categories = copy.tr.categories;
  const first = [
    'taco',
    'pizza',
    'steak',
    'burger',
    'coffee',
    'ice',
    'sandwich',
    'fish',
    'salad',
    'breakfast',
    'dumplings',
    'fajitas',
  ];
  const rank = (d) => (first.includes(d.id) ? first.indexOf(d.id) : first.length);
  const menu = [...window.PLATEUP_DISHES].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'tr'),
  );
  const normalize = (value) =>
    value
      .toLocaleLowerCase('tr')
      .replaceAll('ı', 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const index = new Map(
    menu.map((d) => [
      d.id,
      normalize(
        [
          d.name,
          d.en,
          d.ingredients,
          ...d.variants,
          window.RECIPES_EN?.[d.id]?.ingredients || '',
          ...(window.RECIPES_EN?.[d.id]?.variants || []),
          d.id,
        ].join(' '),
      ),
    ]),
  );
  const media = matchMedia('(max-width:860px)');
  const size = () => (media.matches ? 8 : 12);
  let chosen = menu[0],
    category = 0,
    page = 0,
    matches = menu;
  const sprite = (id) =>
    '<svg aria-hidden="true" viewBox="0 0 32 24" shape-rendering="crispEdges">' +
    (window.MEALS[id] || '') +
    '</svg>';
  const name = (d) => (language === 'en' ? d.en : d.name);
  const special = $('special-dish');
  const board = special.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function paintSpecial(dish) {
    special.innerHTML = window.MEALS[dish.id];
    special.dataset.id = dish.id;
    // Center the painted pixels, including the short dishes at the foot of the sprite.
    const { x, y, width, height } = special.getBBox();
    const left = Math.round(38 - 2 * x - width);
    const top = Math.round(29 - 2 * y - height);
    special.setAttribute('transform', `translate(${left} ${top}) scale(2)`);
  }
  function displaySpecial(dish) {
    $('tray').innerHTML = window.MEALS[dish.id];
    board.getAnimations().forEach((flip) => flip.cancel());
    if (special.dataset.id === dish.id) return;
    if (!special.dataset.id || reducedMotion.matches) {
      paintSpecial(dish);
      return;
    }
    const flip = board.animate({ transform: ['scaleY(1)', 'scaleY(0)'] }, {
      duration: 100, easing: 'steps(3, end)', fill: 'forwards',
    });
    flip.onfinish = () => {
      if (flip.playState !== 'finished') return;
      paintSpecial(dish);
      flip.cancel();
      if (!reducedMotion.matches)
        board.animate({ transform: ['scaleY(0)', 'scaleY(1)'] }, { duration: 120, easing: 'steps(3, end)' });
    };
  }
  function show(dish) {
    chosen = dish;
    $('ticket').hidden = !dish;
    displaySpecial(dish || menu[0]);
    if (!dish) {
      $('ticket').replaceChildren();
      return;
    }
    for (const button of $('items').children)
      button.setAttribute('aria-pressed', String(button.dataset.id === dish.id));
    const recipe = language === 'en' ? window.RECIPES_EN?.[dish.id] : dish;
    const ingredients = recipe?.ingredients || '';
    const variants = recipe?.variants || [];
    const cat = categories.indexOf(dish.category);
    $('ticket').innerHTML =
      '<div class="caption"><span>' +
      t.categories[cat] +
      '</span><span>#' +
      String(menu.indexOf(dish) + 1).padStart(2, '0') +
      '</span></div>' +
      sprite(dish.id) +
      '<h3>' +
      name(dish) +
      '</h3>' +
      (ingredients ? '<p>' + ingredients + '</p>' : '') +
      (variants.length
        ? '<p class="extras"><b>' + t.options + '</b><br>' + variants.join(' · ') + '</p>'
        : '') +
      (t.reports[dish.id] ? '<p class="report">' + t.reports[dish.id] + '</p>' : '') +
      ((window.PLATEUP_DECISION_IDS || []).includes(dish.id)
        ? '<p><button class="graph-link">' + t.decision + ' ↗</button></p>'
        : '');
    const graph = $('ticket').querySelector('.graph-link');
    if (graph) graph.onclick = () => window.selectPlateupDecision?.(dish.id);
  }
  function render(keep = false) {
    const pages = Math.ceil(matches.length / size());
    page = Math.min(Math.max(0, pages - 1), Math.max(page, 0));
    const start = page * size(),
      visible = matches.slice(start, start + size());
    $('items').replaceChildren();
    for (const dish of visible) {
      const button = document.createElement('button');
      button.dataset.id = dish.id;
      button.setAttribute('aria-controls', 'ticket');
      button.innerHTML = sprite(dish.id) + '<span>' + name(dish) + '</span>';
      button.onclick = () => show(dish);
      $('items').append(button);
    }
    $('none').hidden = !!visible.length;
    $('paging').hidden = pages < 2;
    $('page').textContent = page + 1 + ' / ' + pages;
    $('count').textContent = visible.length
      ? start + 1 + '–' + (start + visible.length) + ' / ' + matches.length
      : '';
    $('previous').disabled = page === 0;
    $('next').disabled = page >= pages - 1;
    show(keep && visible.includes(chosen) ? chosen : visible[0]);
  }
  function search() {
    const words = normalize($('query').value).split(' ');
    matches = menu.filter(
      (d) =>
        (!category || categories[category] === d.category) &&
        words.every((word) => index.get(d.id).includes(word)),
    );
    [...$('categories').children].forEach((button, i) =>
      button.setAttribute('aria-pressed', String(i === category)),
    );
    page = 0;
    render();
  }
  categories.forEach((_, i) => {
    const button = document.createElement('button');
    button.onclick = () => {
      category = i;
      search();
    };
    $('categories').append(button);
  });
  $('query').oninput = search;
  $('clear').onclick = () => {
    category = 0;
    $('query').value = '';
    search();
    $('query').focus();
  };
  $('previous').onclick = () => {
    page--;
    render();
  };
  $('next').onclick = () => {
    page++;
    render();
  };
  media.addEventListener('change', () => {
    page = Math.max(0, Math.floor(matches.indexOf(chosen) / size()));
    render(true);
  });
  const stage = document.querySelector('.stage').cloneNode(true);
  stage.querySelector('#tray').removeAttribute('id');
  $('crew-stage').append(stage);
  function selectJob(job) {
    root.dataset.job = job;
    document.querySelectorAll('[data-job-button]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.jobButton === job));
    });
  }
  $('team').onclick = (event) => {
    const button = event.target.closest('[data-job-button]');
    if (button) selectJob(button.dataset.jobButton);
  };
  function translate() {
    root.lang = language;
    t = copy[language];
    document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
      .forEach((meta) => (meta.content = t.description));
    document.querySelectorAll('meta[property="og:image:alt"], meta[name="twitter:image:alt"]')
      .forEach((meta) => (meta.content = t.shareAlt));
    $('language').textContent = language === 'tr' ? 'EN' : 'TR';
    $('language').setAttribute('aria-label', t.switchLanguage);
    $('theme').setAttribute('aria-label', t.theme);
    $('query').placeholder = t.search;
    $('previous').setAttribute('aria-label', t.prev);
    $('next').setAttribute('aria-label', t.next);
    document
      .querySelectorAll('[data-label-tr]')
      .forEach((el) => el.setAttribute('aria-label', el.getAttribute('data-label-' + language)));
    document.querySelectorAll('.close').forEach((b) => b.setAttribute('aria-label', t.close));
    [...$('categories').children].forEach((b, i) => (b.textContent = t.categories[i]));
    $('team').innerHTML = t.jobs
      .map(
        ([role, description], i) =>
          `<button class="job" data-job-button="${i}"><span>${role}</span>${description}</button>`,
      )
      .join('');
    selectJob(root.dataset.job || '');
    document.querySelectorAll('.kitchen button').forEach((b, i) => {
      b.title = t.jobs[i][0];
      b.setAttribute('aria-label', b.title);
    });
    $('keys').innerHTML = t.keys.map((key, i) => '<dt>F' + (i + 1) + '</dt><dd>' + key + '</dd>').join('');
    render(true);
    document.dispatchEvent(new Event('plateup-language'));
  }
  $('language').onclick = () => {
    language = language === 'tr' ? 'en' : 'tr';
    save('plateup-language', language);
    translate();
  };
  const defaultTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.theme = stored('plateup-theme') || defaultTheme;
  const themeColor = () => {
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root)
      .getPropertyValue('--paper')
      .trim();
  };
  themeColor();
  $('theme').onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (!reducedMotion.matches) {
      document.querySelector('.hero-art').animate(
        [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }],
        { duration: 240, easing: 'steps(6, end)' },
      );
    }
    save('plateup-theme', root.dataset.theme);
    themeColor();
  };
  function openDialog(id, job) {
    const dialog = $(id);
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    if (id === 'crew') {
      stage.querySelector('svg').innerHTML = $('tray').innerHTML;
      if (job !== undefined) selectJob(job);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  document
    .querySelectorAll('[data-dialog]')
    .forEach((button) => (button.onclick = () => openDialog(button.dataset.dialog, button.dataset.job)));
  document.querySelectorAll('dialog').forEach(
    (dialog) =>
      (dialog.onclick = (event) => {
        const r = dialog.getBoundingClientRect();
        if (
          event.target === dialog &&
          (event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom)
        )
          dialog.close();
      }),
  );
  const anchors = { kurulum: 'help', tuslar: 'help', plan: 'notes', notlar: 'notes', roller: 'crew' };
  function checkHash() {
    const id = anchors[location.hash.slice(1)];
    if (id) openDialog(id);
  }
  window.addEventListener('hashchange', checkHash);
  document.addEventListener('DOMContentLoaded', () => show(chosen));
  search();
  translate();
  checkHash();
})();
