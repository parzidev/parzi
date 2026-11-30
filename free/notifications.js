(() => {
  const button = document.querySelector('#notifications-toggle');
  const status = document.querySelector('#notifications-status');
  const base = 'https://clashcompass.com/api/free-notifications/';
  const storageKey = 'parzi-free-notifications';
  let registration, subscription, pendingSubscription, key, applicationKey, busy = false;
  const tell = text => { status.textContent = text; };
  const optedIn = () => { try { return localStorage.getItem(storageKey) === '1'; } catch { return false; } };
  const save = value => { try { localStorage.setItem(storageKey, value ? '1' : '0'); } catch {} };
  function update() {
    button.classList.toggle('enabled', Boolean(subscription));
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
  async function enable() {
    let current;
    try {
      current = pendingSubscription || await registration.pushManager.getSubscription();
      if (!current) current = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey });
      pendingSubscription = current;
    } catch (error) {
      tell(`Tarayıcı aboneliği oluşturulamadı${error?.message ? `: ${error.message}` : '.'}`);
      return;
    }
    try { await request('subscribe', current.toJSON()); }
    catch { tell('İzin verildi; abonelik kaydedilemedi. Tekrar deneyin.'); return; }
    subscription = current; save(true); tell('Bildirimler açıldı.');
  }
  async function resume() {
    if (busy || !registration || !optedIn() || Notification.permission !== 'granted' || subscription) return;
    busy = true; button.disabled = true;
    try { await enable(); } finally { busy = false; update(); button.disabled = false; }
  }
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true; button.disabled = true;
    try {
      if (subscription) {
        await request('unsubscribe', { endpoint: subscription.endpoint });
        await subscription.unsubscribe(); subscription = null; pendingSubscription = null; save(false); tell('Bildirimler kapatıldı.');
      } else {
        save(true);
        if (Notification.permission === 'denied') { tell('Bildirimler tarayıcıda engelli.'); return; }
        if (Notification.permission === 'default' && !pendingSubscription) {
          try { pendingSubscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey }); }
          catch (error) { tell(Notification.permission === 'denied' ? 'Bildirimler tarayıcıda engelli.' : `Bildirim izni veya aboneliği alınamadı${error?.message ? `: ${error.message}` : '.'}`); return; }
        }
        await enable();
      }
    } catch (error) { tell(`Bildirim ayarı değiştirilemedi${error?.message ? `: ${error.message}` : '.'}`); }
    finally { busy = false; update(); button.disabled = false; }
  });
  (async () => {
    const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (appleMobile && !standalone) {
      const help = 'Bildirim için Paylaş → Ana Ekrana Ekle. Ardından ana ekrandaki simgeden aç.';
      button.disabled = false;
      button.setAttribute('aria-label', 'Bildirim kurulumu');
      button.title = 'Ana ekrana ekle';
      tell(help);
      button.addEventListener('click', event => { event.stopImmediatePropagation(); tell(help); }, { capture: true });
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      const help = appleMobile ? 'Bildirim için iOS veya iPadOS 16.4 ve üzeri gerekir.' : 'Bu tarayıcı bildirimleri desteklemiyor.';
      button.setAttribute('aria-label', help); button.title = help; tell(help); return;
    }
    try {
      const [reg, result] = await Promise.all([navigator.serviceWorker.register('/free/service-worker.js', { scope: '/free/', updateViaCache: 'none' }), request('key')]);
      if (typeof result.public_key !== 'string' || !result.public_key) throw Error('Anahtar alınamadı.');
      registration = reg; key = result.public_key;
      const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4));
      applicationKey = Uint8Array.from(raw, char => char.charCodeAt(0));
      await activeWorker(reg);
      const current = await reg.pushManager.getSubscription(); pendingSubscription = current;
      if (current && Notification.permission === 'granted') {
        try { await request('subscribe', current.toJSON()); subscription = current; save(true); }
        catch { tell('İzin verildi; abonelik kaydedilemedi. Tekrar deneyin.'); }
      }
      update(); button.disabled = false;
      if (Notification.permission === 'denied') tell('Bildirimler tarayıcıda engelli.');
      if (navigator.permissions) navigator.permissions.query({ name: 'notifications' }).then(permission => {
        permission.onchange = () => {
          if (permission.state === 'granted') resume();
          else if (permission.state === 'denied') { subscription = null; update(); tell('Bildirimler tarayıcıda engelli.'); }
        };
      }).catch(() => {});
      window.addEventListener('focus', resume);
    } catch (error) { button.setAttribute('aria-label', 'Bildirimler kullanılamıyor'); button.title = 'Bildirimler kullanılamıyor'; tell(`Bildirimler başlatılamadı${error?.message ? `: ${error.message}` : '.'}`); }
  })();
})();
