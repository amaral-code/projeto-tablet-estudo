// Só cuida dos avisos. Não guarda página nem número: dado velho não pode parecer novo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let n = {};
  try {
    n = e.data.json();
  } catch {
    // O navegador exige mostrar alguma coisa a cada push.
  }
  e.waitUntil(self.registration.showNotification(n.title || 'Central do jogo', { body: n.body || 'Abra o painel para ver.', tag: n.id, icon: '/icone-192.png', badge: '/selo-96.png', lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const go = String(e.notification.tag || '').startsWith('bug') ? '/#bugs' : '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (open) => {
      if (!open.length) return self.clients.openWindow(go);
      await open[0].focus();
      return open[0].navigate(go).catch(() => {});
    }),
  );
});
