(() => {
  const films = window.films, root = document.documentElement;
  const image = (film, size) => `https://image.tmdb.org/t/p/${size}/${film.still}`;
  const page = film => `https://www.themoviedb.org/${film.type}/${film.id}`;
  const wanted = new URLSearchParams(location.search).get('film');
  const start = Math.max(0, films.findIndex(f => f.id === wanted));

  // The same city as the home page, always after dark here: that is when the roof opens.
  const el = id => document.getElementById(id);
  window.mood = window.createMood(21 * 60 + 40);
  const city = window.createCity(el('sky'), el('hills'), el('city'), null, { bare: true });
  let width = 0;
  function paint() {
    // Phones change height while scrolling; the backdrop only follows the width.
    if (innerWidth === width) return;
    width = innerWidth; city.resize(innerWidth, el('roof').clientHeight);
  }
  paint(); addEventListener('resize', paint);

  const spill = el('spill'), cast = el('cast'), projected = cast.firstElementChild;
  document.addEventListener('scenechange', ({ detail }) => { spill.src = image(films[detail.index], 'w300'); });
  const line = "not every film i've seen; the ones i go back to once a month";
  const scenes = films.map((film, i) => ({
    id: film.id, title: film.title, src: image(film, 'w1280'), thumb: image(film, 'w300'), url: page(film), position: film.at, kind: 'film',
    alt: `${film.title} (${film.year})`, subtitle: i === start ? line : film.title, label: `${film.title}, ${film.year}`,
    duration: i === start || film.title.length > 23 ? 9 : film.title.length > 13 ? 7 : 5.5
  }));
  const player = window.mountPlayer(scenes, start);

  // End credits. Whatever you point at is projected across the whole page.
  const credits = el('credits');
  credits.innerHTML = films.map((film, i) => `<a href="${page(film)}" data-film="${i}"><small>${film.year}</small><span></span></a>`).join('');
  credits.querySelectorAll('a').forEach((a, i) => {
    a.lastElementChild.textContent = films[i].title;
    if (films[i].type === 'tv') a.firstElementChild.textContent += ' series';
  });
  let shown = -1;
  function project(i) {
    if (i === shown) return;
    shown = i;
    credits.querySelectorAll('.lit').forEach(a => a.classList.remove('lit'));
    cast.classList.toggle('on', i >= 0);
    if (i < 0) return;
    credits.children[i].classList.add('lit');
    projected.src = image(films[i], 'w1280'); projected.style.objectPosition = films[i].at;
  }
  const point = event => { const a = event.target.closest?.('[data-film]'); if (a) project(+a.dataset.film); };
  if (matchMedia('(hover:hover)').matches) credits.addEventListener('pointerover', point);
  credits.addEventListener('focusin', point);
  // Without a pointer, the title crossing the middle of the screen is the one projected.
  let queued = false;
  function roll() {
    queued = false;
    const box = credits.getBoundingClientRect(), middle = innerHeight * .5;
    root.classList.toggle('rolling', box.top < innerHeight * .62);
    if (box.top > middle || box.bottom < middle) return project(-1);
    if (matchMedia('(hover:hover)').matches && shown >= 0 && credits.matches(':hover')) return;
    let best = 0, near = Infinity;
    for (let i = 0; i < credits.children.length; i++) {
      const r = credits.children[i].getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - middle);
      if (d < near) { near = d; best = i; }
    }
    project(best);
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(roll); } }, { passive: true });
  roll();
})();
