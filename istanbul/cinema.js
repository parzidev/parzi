(() => {
  'use strict';
  // His own list first, then the ones picked from it to watch next.
  const own = window.films.length, films = [...window.films, ...window.nextFilms], root = document.documentElement;
  const el = id => document.getElementById(id);
  const image = (film, size) => `https://image.tmdb.org/t/p/${size}/${film.still}`;
  const page = film => `https://www.themoviedb.org/${film.type}/${film.id}`;
  const wanted = new URLSearchParams(location.search).get('film');
  const start = Math.max(0, films.findIndex(f => f.id === wanted));

  // Sky, hills and city are three plates, printed once per size.
  const roof = el('roof'), screen = el('screen'), spill = el('spill'), projector = el('projector');
  const plates = Array.from({length: 3}, () => document.createElement('canvas'));
  window.mood = window.createMood(21 * 60 + 40);
  const city = window.createCity(...plates, null, { bare: true });
  let lastSize = '', currentImage;

  function skyline() {
    if (document.fullscreenElement || projector.classList.contains('is-full')) return;
    const box = screen.getBoundingClientRect(), w = root.clientWidth;
    const overhead = getComputedStyle(root).getPropertyValue('--overhead').trim() === '1';
    const bottom = Math.round(scrollY + (overhead ? box.top + 12 : box.bottom - box.height * .07));
    const size = [w, bottom, box.width, box.height].join('/');
    if (!box.width || bottom <= 0) return;
    if (size === lastSize) return reflect();
    lastSize = size;

    // Frame Galata and the mosque in the wings, or above a narrow screen.
    const margin = (1 - box.width / w) / 4;
    const span = overhead ? 1 : Math.min(1, .664 / (1 - 2 * margin));
    const left = overhead ? 0 : Math.min(1 - span, .508 - span / 2 + Math.max(0, .088 - margin) * .34);
    const width = Math.min(1420, Math.round(w / span));
    const height = Math.round(bottom * width * span / (.68 * w));
    city.resize(width, height);

    // A single, slightly undersampled print keeps the warm windows distinct.
    const scale = Math.min(overhead ? .78 : .48, 960 / w);
    roof.width = Math.round(w * scale);
    roof.height = Math.round(bottom * scale);
    roof.style.height = bottom + 'px';
    const context = roof.getContext('2d');
    context.imageSmoothingQuality = 'high';
    plates.forEach((plate, i) => {
      const extra = i ? 48 : 0;
      const ratio = plate.width / (width + extra * 2);
      context.drawImage(plate, (left * width + extra) * ratio, 0, width * span * ratio,
        plate.height * .68, 0, 0, roof.width, roof.height);
      plate.width = plate.height = 1;
    });
    reflect();
  }

  // Project the edges of the actual crop onto the surrounding roof. The empty
  // outer pixels soften the light when this tiny canvas is stretched to size.
  function reflect() {
    const ctx = spill.getContext('2d'), img = currentImage;
    ctx.clearRect(0, 0, spill.width, spill.height);
    if (!img?.naturalWidth || !screen.offsetHeight) return;
    const [x, y] = frame.style.objectPosition.split(' ').map(n => parseFloat(n) / 100);
    const scale = Math.max(screen.offsetWidth / img.naturalWidth, screen.offsetHeight / img.naturalHeight);
    const w = screen.offsetWidth / scale, h = screen.offsetHeight / scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - w) * x, (img.naturalHeight - h) * y, w, h, 1, 1, 12, 8);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = .6;
    for (const x of [1, 12]) for (const y of [1, 8]) ctx.fillRect(x, y, 1, 1);
    ctx.restore();
  }
  const frame = el('frame');
  document.addEventListener('scenechange', ({detail}) => {
    currentImage = detail.image;
    reflect();
  });
  skyline();
  new ResizeObserver(skyline).observe(screen);
  document.addEventListener('fullscreenchange', skyline);

  const line = "not every film i've seen; the ones i go back to once a month";
  const framing = {
    '11324': '6% 30%', '1359': '100% 20%', '1495': '65% 25%', '1396': '56% 26%',
    '37799': '47% 10%', '318846': '40% 6%', '83542': '96% 28%', '453': '78% 18%',
    '94605': '61% 30%'
  };
  const scenes = films.map((film, i) => ({
    id: film.id, title: film.title, src: image(film, 'w1280'), thumb: image(film, 'w300'), url: page(film),
    position: framing[film.id] || film.at, thumbPosition: film.at,
    alt: `${film.title} (${film.year})`, subtitle: i === start && i < own ? line : film.title,
    count: i < own ? `${String(i + 1).padStart(2, '0')} / ${own}` : `next ${String(i - own + 1).padStart(2, '0')} / ${films.length - own}`, part: i === own, label: `${film.title}, ${film.year}`,
    duration: i === start && i < own || film.title.length > 23 ? 9 : film.title.length > 13 ? 7 : 5.5
  }));
  window.mountPlayer(scenes, start);

  const credits = el('credits'), cast = el('cast'), projected = cast.firstElementChild;
  const shots = el('strip').children;
  const hover = matchMedia('(hover: hover)'), links = [];
  films.forEach((film, i) => {
    if (i === own) {
      const heading = document.createElement('h2');
      heading.id = 'next-films';
      heading.tabIndex = -1;
      heading.textContent = 'next';
      credits.append(heading);
    }
    const link = document.createElement('a'), year = document.createElement('small'), title = document.createElement('span');
    link.href = page(film);
    link.dataset.film = i;
    year.textContent = film.year + (film.type === 'tv' ? ' series' : '');
    title.textContent = film.title;
    link.setAttribute('aria-label', `${film.title}, ${year.textContent}`);
    link.append(year, title);
    credits.append(link);
    links.push(link);
  });

  let shown = -1, pending, timer, queued = false;
  function project(i) {
    if (i === shown) return;
    links[shown]?.classList.remove('lit');
    shown = i;
    clearTimeout(timer);
    if (pending) {
      pending.onload = pending.onerror = null;
      pending.removeAttribute('src');
      pending = null;
    }
    if (i < 0) {
      cast.classList.remove('on');
      return;
    }
    const scene = scenes[i], thumb = shots[i]?.firstElementChild;
    function show(source) {
      if (i !== shown) return;
      projected.style.objectPosition = scene.position;
      projected.src = source;
      cast.classList.add('on');
    }
    links[i].classList.add('lit');
    if (frame.complete && frame.naturalWidth && frame.src === scene.src) return show(frame.src);
    if (thumb?.complete && thumb.naturalWidth) show(thumb.src);
    // Wait for scrolling to settle before fetching another full projection.
    timer = setTimeout(() => {
      const still = new Image();
      pending = still;
      still.onload = () => {
        show(still.src);
        pending = null;
      };
      still.onerror = () => {
        if (still.src !== scene.thumb) still.src = scene.thumb;
        else { pending = null; cast.classList.remove('on'); }
      };
      still.src = navigator.connection?.saveData ? scene.thumb : scene.src;
    }, 80);
  }
  function point(event) {
    const link = event.target.closest('[data-film]');
    if (link) project(+link.dataset.film);
  }
  credits.addEventListener('pointerover', event => {
    if (hover.matches && event.pointerType !== 'touch') point(event);
  });
  credits.addEventListener('focusin', point);
  function roll() {
    queued = false;
    if (document.fullscreenElement || projector.classList.contains('is-full')) return;
    const box = credits.getBoundingClientRect(), middle = innerHeight * .5;
    const first = credits.firstElementChild.getBoundingClientRect(), last = credits.lastElementChild.getBoundingClientRect();
    root.classList.toggle('rolling', box.top < middle);
    if (first.top > innerHeight * .88 || last.bottom < 0) return project(-1);
    const focused = document.activeElement;
    if (focused?.parentNode === credits && focused.matches(':focus-visible')) {
      const pos = focused.getBoundingClientRect();
      if (pos.bottom > 0 && pos.top < innerHeight) return project(+focused.dataset.film);
    }
    if (hover.matches) {
      const under = credits.querySelector('a:hover');
      if (under) return project(+under.dataset.film);
    }
    if (first.top >= middle) return project(0);
    if (last.bottom <= middle) return project(films.length - 1);
    // The second list opens on its own first film while its heading passes.
    const heading = el('next-films').getBoundingClientRect().top;
    if (heading < innerHeight * .75 && links[own].getBoundingClientRect().top > middle) return project(own);
    const centered = document.elementFromPoint(innerWidth / 2, middle)?.closest('[data-film]');
    if (centered) project(+centered.dataset.film);
  }
  function scheduleRoll() {
    if (!queued) { queued = true; requestAnimationFrame(roll); }
  }
  addEventListener('scroll', scheduleRoll, { passive: true });
  addEventListener('resize', scheduleRoll);
  addEventListener('pageshow', scheduleRoll);
  // Background tabs can defer both scroll events and animation frames.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) roll(); });
  roll();
})();
