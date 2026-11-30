self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data.json(); } catch (_) {}
  event.waitUntil(self.registration.showNotification(typeof data.title === 'string' ? data.title : 'Ücretsiz ödüller', {
    body: typeof data.body === 'string' ? data.body : '', tag: typeof data.id === 'string' ? data.id : 'free-reward', data: { url: '/free/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const page = windows.find(client => { const url = new URL(client.url); return url.origin === self.location.origin && url.pathname === '/free/'; });
    if (page) return page.focus();
    return self.clients.openWindow('/free/');
  })());
});
