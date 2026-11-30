(() => {
  const container = document.querySelector('#rewards');
  const formatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Istanbul' });
  const games = { CLASH_OF_CLANS: ['Clash of Clans', 'clans'], CLASH_ROYALE: ['Clash Royale', 'royale'], BRAWL_STARS: ['Brawl Stars', 'brawl'], HAY_DAY: ['Hay Day', 'hayday'], BOOM_BEACH: ['Boom Beach', 'clans'], SQUAD_BUSTERS: ['Squad Busters', 'clans'], MOCO: ['mo.co', 'clans'] };
  let catalog = null, filter = 'all', loading = false;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function imageUrl(value) {
    try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === 'creators.supercell.com' && !u.username && !u.password && !u.port && !u.search && !u.hash && /^\/(seasons-assets|_nuxt)\//.test(u.pathname) && /\.(webp|png|jpe?g|avif|svg)$/i.test(u.pathname) ? u.href : ''; } catch { return ''; }
  }
  function claimUrl(value) {
    try {
      const u = new URL(value), hosts = ['store.supercell.com','link.brawlstars.com','link.clashroyale.com','link.clashofclans.com','link.haydaygame.com'];
      if (u.protocol !== 'https:' || !hosts.includes(u.hostname) || u.username || u.password || u.port || u.hash || [...u.searchParams.keys()].some(k => !['voucher','action','code'].includes(k))) return '';
      if (u.hostname === 'store.supercell.com' ? !/^\/(clashofclans|clashroyale|brawlstars|hayday|boombeach|squadbusters|moco)$/.test(u.pathname) : !u.pathname.startsWith('/voucher/')) return '';
      return u.href;
    } catch { return ''; }
  }
  const image = (src, className) => src ? `<img class="${className}" src="${escape(src)}" alt="" loading="lazy">` : '';
  function fresh(snapshot) { const age = Date.now() - Date.parse(snapshot?.updatedAt); return snapshot?.status === 'ok' && Number.isFinite(age) && age >= -30000 && age <= 120000; }
  function giveawayFresh(quest) { const age = Date.now() - Date.parse(quest.observedAt); return quest.availabilityStatus === 'ok' && Number.isFinite(age) && age >= -30000 && age <= 120000; }
  function renderLevels(q, isFresh) {
    if (!Array.isArray(q.levels)) return '';
    return `<section class="level-rewards" aria-label="Seviye ödülleri"><h3>Seviye ödülleri</h3>${q.levels.map(level => {
      const state = isFresh ? (q.completed || level.level < q.currentLevel ? 'Tamamlandı' : level.level === q.currentLevel ? 'Mevcut seviye' : 'Kilitli') : '';
      return `<div class="level"><div class="level-heading"><h4>Seviye ${escape(level.level)}</h4><span class="level-status">${state}</span></div>${(Array.isArray(level.items) ? level.items : []).map(item => {
        const src = item.type === 'lootkey' ? 'assets/levels/lootkey.png' : imageUrl(item.imageUrl);
        return `<div class="level-item">${image(src, '')}<div><div class="level-name">${escape(item.name)} <span>×${escape(item.amount)}</span></div><div class="level-detail">${item.linkAmount == null ? 'İçerik üreticisi ödülü' : `Dağıtım: ${escape(item.linkAmount)} bağlantı`}</div></div></div>`;
      }).join('')}</div>`;
    }).join('')}</section>`;
  }
  function active(q) {
    const now = Date.now(), end = Date.parse(q.endsAt), start = Date.parse(q.startsAt);
    return games[q.game] && Number.isFinite(end) && end > now && Number.isFinite(start) && start <= now && (q.type === 'QR_BLASTER' || (q.type === 'GIVEAWAY' && Number.isInteger(q.remaining) && q.remaining > 0));
  }
  function render() {
    const quests = Array.isArray(catalog?.quests) ? catalog.quests.filter(active) : [];
    const catalogFresh = fresh(catalog);
    container.innerHTML = quests.map(q => {
      const [game, key] = games[q.game];
      const giveaway = q.type === 'GIVEAWAY';
      const art = imageUrl(q.imageUrl), prize = imageUrl(q.playerReward?.imageUrl) || art;
      const title = q.playerReward?.name || q.title;
      const amount = q.playerReward?.amount > 1 ? ` ×${escape(q.playerReward.amount)}` : '';
      const status = giveaway ? (giveawayFresh(q) ? `Kalan: ${escape(q.remaining)}` : 'Kalan sayı güncel değil') : catalogFresh ? (q.completed ? 'Tüm seviyeler tamamlandı' : `Seviye ${escape(q.currentLevel)}${q.scansLeft == null ? '' : ` · Sonraki seviyeye ${escape(q.scansLeft)} tarama`}`) : 'İlerleme güncel değil';
      const url = giveaway ? '' : claimUrl(q.claimUrl);
      return `<article class="card card-${key}" data-game="${escape(game)}" data-end="${escape(q.endsAt)}" ${filter !== 'all' && filter !== game ? 'hidden' : ''}>
        <div class="art${giveaway ? ' giveaway-art' : ''}">${image(art, 'banner')}<span class="event">${giveaway ? 'Çekiliş' : 'Ödül'}</span>${giveaway ? '' : image(prize, 'prize')}</div>
        <div class="card-body"><div class="game">${escape(game)}</div><h2>${escape(title)}${amount}</h2>
        <div class="timing"><div><span class="timing-label">BİTİŞ</span><time datetime="${escape(q.endsAt)}">${escape(formatter.format(new Date(q.endsAt)))}</time></div><div class="remaining"><span class="timing-label">KALAN SÜRE</span><span class="countdown"></span></div></div>
        <div class="progress-status">${status}</div>${url ? `<a class="claim" href="${escape(url)}" target="_blank" rel="noopener noreferrer">Ödülü al</a>` : ''}${giveaway ? '' : renderLevels(q, catalogFresh)}</div></article>`;
    }).join('');
    if (!quests.length) container.innerHTML = `<p class="catalog-status">${catalog?.status === 'ok' ? 'Aktif ödül yok.' : 'Ödüller alınamadı.'}</p>`;
    updateTimers();
  }
  function updateTimers() {
    document.querySelectorAll('.card').forEach(card => {
      const seconds = Math.floor((Date.parse(card.dataset.end) - Date.now()) / 1000);
      if (seconds <= 0) { card.remove(); return; }
      const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600), minutes = Math.floor(seconds % 3600 / 60);
      card.querySelector('.countdown').textContent = `${days ? `${days}g ` : ''}${hours}sa ${minutes}dk ${seconds % 60}sn`;
    });
  }
  async function refresh() {
    if (loading) return; loading = true;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('https://clashcompass.com/api/creator-rewards', { credentials: 'omit', cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw Error('catalog');
      const result = await response.json();
      if (!Array.isArray(result.quests)) throw Error('catalog');
      catalog = result;
    } catch { catalog = { ...catalog, status: 'unavailable' }; }
    finally { clearTimeout(timer); loading = false; render(); }
  }
  document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    document.querySelectorAll('.filter').forEach(item => { const selected = item === button; item.classList.toggle('active', selected); item.setAttribute('aria-pressed', String(selected)); });
    document.querySelectorAll('.card').forEach(card => { card.hidden = filter !== 'all' && card.dataset.game !== filter; });
  }));
  refresh(); setInterval(refresh, 30000); setInterval(updateTimers, 1000);
})();
