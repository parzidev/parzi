(() => {
  const button = document.querySelector('#notifications-toggle');
  const status = document.querySelector('#notifications-status');
  const base = 'https://clashcompass.com/api/free-notifications/';
  const storageKey = 'parzi-free-notifications';
  let registration, subscription, key;
  const tell = text => { status.textContent = text; };
  const optedIn = () => { try { return localStorage.getItem(storageKey) === '1'; } catch { return false; } };
  const save = value => { try { localStorage.setItem(storageKey, value ? '1' : '0'); } catch {} };
  function update() {
    button.textContent = subscription ? '🔔' : 'Bildirimleri aç';
    button.setAttribute('aria-pressed', String(Boolean(subscription)));
    button.setAttribute('aria-label', subscription ? 'Bildirimler açık. Kapat' : 'Bildirimleri aç');
    button.title = subscription ? 'Bildirimler açık · Kapat' : 'Bildirimleri aç';
  }
  async function request(path, data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(base + path, { method: data === undefined ? 'GET' : 'POST', credentials: 'omit', headers: data === undefined ? {} : { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), signal: controller.signal });
      const result = await response.json();
      if (!response.ok || (data !== undefined && result.ok !== true)) throw Error('Bildirim ayarı kaydedilemedi.');
      return result;
    } finally { clearTimeout(timer); }
  }
  async function activeWorker(reg) {
    if (reg.active) return;
    const worker = reg.installing || reg.waiting;
    if (!worker) throw Error('Bildirimler başlatılamadı.');
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { worker.removeEventListener('statechange', changed); reject(Error('Bildirimler başlatılamadı.')); }, 10000);
      function changed() { if (worker.state === 'activated' || worker.state === 'redundant') { clearTimeout(timeout); worker.removeEventListener('statechange', changed); worker.state === 'activated' ? resolve() : reject(Error('Bildirimler başlatılamadı.')); } }
      worker.addEventListener('statechange', changed); changed();
    });
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (subscription) {
        await request('unsubscribe', { endpoint: subscription.endpoint });
        await subscription.unsubscribe(); subscription = null; save(false); tell('Bildirimler kapatıldı.');
      } else {
        const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (permission !== 'granted') { tell(permission === 'denied' ? 'Bildirimler tarayıcıda engelli.' : 'Bildirim izni verilmedi.'); return; }
        const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4));
        let current = await registration.pushManager.getSubscription();
        const created = !current;
        if (!current) current = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, char => char.charCodeAt(0)) });
        try { await request('subscribe', current.toJSON()); } catch (error) { if (created) await current.unsubscribe().catch(() => {}); throw error; }
        subscription = current; save(true); tell('Bildirimler açıldı.');
      }
    } catch { tell('Bildirim ayarı değiştirilemedi.'); }
    finally { update(); button.disabled = false; }
  });
  (async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { button.textContent = 'Bildirimler desteklenmiyor'; tell(''); return; }
    try {
      const [reg, result] = await Promise.all([navigator.serviceWorker.register('/free/service-worker.js', { scope: '/free/', updateViaCache: 'none' }), request('key')]);
      if (typeof result.public_key !== 'string' || !result.public_key) throw Error('key');
      registration = reg; key = result.public_key; await activeWorker(reg);
      const current = await reg.pushManager.getSubscription();
      if (current && optedIn() && Notification.permission === 'granted') { await request('subscribe', current.toJSON()); subscription = current; }
      else if (current && !optedIn()) { await request('unsubscribe', {endpoint: current.endpoint}); await current.unsubscribe(); }
      update(); button.disabled = false;
      if (Notification.permission === 'denied') tell('Bildirimler tarayıcıda engelli.');
    } catch { button.textContent = 'Bildirimler kullanılamıyor'; tell('Bildirimler başlatılamadı.'); }
  })();
})();
