// Everything below the surface. The city stays above; the work is under water.
(() => {
  const dialog = document.getElementById('below'), { apps, projects, links } = window.work;
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const views = { index: 'list', apps: 'apps', services: 'services', experiments: 'experiments', films: 'my films', about: 'about' };
  const of = kind => projects.filter(p => p.kind === kind);
  const host = url => url.startsWith('/') ? 'parzi.dev' + url.replace(/\/$|\.html$/, '') : new URL(url).host;
  const accounts = { linkedin: { platform: 'linkedin', account: 'parzi' }, github: { platform: 'github', account: '@parzidev' }, mail: { platform: 'email', account: 'me@parzi.dev' }, spotify: { platform: 'spotify', account: 'Parzi' }, discord: { platform: 'discord', account: 'parzidev' }, twitter: { platform: 'twitter', account: '@parzidev' }, instagram: { platform: 'instagram', account: '@parzi.dev' } };
  let returnTo, current = null;

  const parts = {
    apps: () => apps.map(app => `<article class="app">
        <a class="app-name" href="${esc(app.url)}"><img src="${esc(app.icon)}" alt="" width="180" height="180"><h3>${esc(app.name)}</h3></a>
        <p>${esc(app.what)}<br><a href="${esc(app.url)}" aria-label="${esc(app.name)} on the App Store">App Store ↗</a></p>
        <div class="shots" tabindex="0" role="group" aria-label="${esc(app.name)} screenshots">${app.shots.map((shot, i) => `<img src="${esc(shot)}" alt="${esc(app.name)} screenshot ${i + 1}" width="460" height="996" loading="lazy" draggable="false">`).join('')}</div>
      </article>`).join(''),
    grid: kind => `<div class="works">${of(kind).map(p => `<a class="work" href="${esc(p.url)}">
        <img src="${esc(p.shot)}" alt="" width="1120" height="700" loading="lazy"><h3>${esc(p.name)}</h3><p>${esc(p.what)}</p><small>${esc(host(p.url))} ↗</small></a>`).join('')}</div>`,
    names: (label, list) => `<section class="names"><h3>${label}</h3><p>${list.map(i => `<a href="${esc(i.url)}" data-shot="${esc(i.shot || i.shots[0])}" data-tall="${i.shots ? 1 : ''}">${esc(i.name)}</a>`).join(' ')}</p></section>`,
    social: () => `<nav class="social" aria-label="Links">${Object.entries(links).map(([name, url]) => `<a href="${esc(url)}" data-social="${name}">${name}</a>`).join(' ')}</nav>`
  };
  const render = {
    index: () => `<div class="peek" aria-hidden="true"><img alt=""></div>${parts.names('apps', apps)}${parts.names('services', of('services'))}${parts.names('experiments', of('experiments'))}
      <section class="names"><h3>elsewhere</h3>${parts.social()}</section>`,
    apps: parts.apps,
    services: () => parts.grid('services'),
    experiments: () => parts.grid('experiments'),
    about: () => `<div class="about"><img src="/images/hava/${portrait()}.webp" alt="portrait of Parzi in this weather" width="448" height="630">
      <div><p class="who">parzi dinç,<br>software engineer<br>in istanbul.</p>
      <p class="what">mostly python, javascript and swift.<br>backend, apis, scraping, data, ml.</p>
      <dl><div><dt>today</dt><dd id="live-steps">${esc(document.getElementById('steps').textContent)}</dd></div><div><dt>right now</dt><dd id="live-sleep">${esc(document.getElementById('sleep').textContent)}</dd></div><div id="live-radio" hidden><dt>on the radio</dt><dd><a href="https://fvk.parzi.dev/"></a></dd></div></dl>
      ${parts.social()}</div></div>`
  };
  function portrait() {
    const mood = window.mood, evening = mood.minutes >= 1020 || mood.minutes < 360, w = window.weather?.kind;
    const name = { snow: 'karli', rain: 'yagmurlu', drizzle: 'ciseleyen', storm: 'firtinali', fog: 'sisli', cloud: 'kapali', partly: 'parcali-bulutlu' }[w] || 'acik';
    return name + (evening ? '-aksam' : '-sabah');
  }
  async function radio() {
    try {
      const res = await fetch('https://fvk.parzi.dev/api/radio', { cache: 'no-store', signal: AbortSignal.timeout(7000) });
      const data = await res.json(), song = data.song || data.current || data.track || data, row = document.getElementById('live-radio');
      if (!row || !song?.title) return;
      row.querySelector('a').textContent = song.title + (song.artist ? ' — ' + song.artist : '');
      row.hidden = false;
    } catch { /* The row only exists while the radio answers. */ }
  }
  function open(id = 'index') {
    if (!render[id]) id = 'index';
    if (!dialog.open) returnTo = document.activeElement;
    current = id;
    dialog.innerHTML = `<div class="surface" data-close></div><div class="deep"><header>
        <h2 id="below-title" style="--letters:${views[id].length}">${views[id]}</h2>
        <nav aria-label="Sections">${Object.entries(views).map(([key, name]) => key === 'films' ? `<a href="myfilms.html">${name}</a>` : `<button type="button" data-view="${key}"${key === id ? ' aria-current="page"' : ''}>${name}</button>`).join('')}</nav>
        <button type="button" class="up" data-close>surface <span aria-hidden="true">↑</span></button>
      </header><div class="content content-${id}">${render[id]()}</div><footer><a href="/index-2026.html">the old site</a><button type="button" data-close>back to the surface ↑</button></footer></div>`;
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add('dived');
    dialog.scrollTop = 0; sink();
    dialog.querySelector('.up').focus({ preventScroll: true });
    if (id === 'about') radio();
  }
  function sink() { document.documentElement.style.setProperty('--sink', -dialog.scrollTop + 'px'); }
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('scroll', sink, { passive: true });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('dived');
    document.documentElement.style.setProperty('--sink', '0px');
    current = null;
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-close]')) return close();
    const view = event.target.closest('[data-view]');
    if (view) return open(view.dataset.view);
    const social = event.target.closest('[data-social]');
    if (social) window.LogParzi?.track('social_link_click', { ...accounts[social.dataset.social], destination: social.href });
  });
  function peek(event) {
    const box = dialog.querySelector('.peek'), link = event.target.closest?.('[data-shot]');
    if (!box) return;
    box.classList.toggle('on', Boolean(link));
    if (!link) return;
    box.classList.toggle('tall', Boolean(link.dataset.tall));
    const image = box.firstElementChild;
    if (image.getAttribute('src') !== link.dataset.shot) image.src = link.dataset.shot;
  }
  dialog.addEventListener('pointerover', peek);
  dialog.addEventListener('focusin', peek);
  window.panels = { open, close, get current() { return current; }, entries: [...apps.map(a => ({ ...a, kind: 'apps' })), ...projects] };
})();
