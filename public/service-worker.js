self.addEventListener('push', (event) => {
  const payload = event.data ? event.data.json() : {}
  const targetUrl = new URL(payload.url || '/', self.location.origin)
  const url = targetUrl.origin === self.location.origin ? targetUrl.href : self.location.origin

  event.waitUntil(self.registration.showNotification('The Taste Bud by Joy', {
    body: [payload.title, payload.body].filter(Boolean).join(' — ') || 'You have a new update.',
    tag: payload.tag || 'new-order',
    icon: '/notification-logo.png',
    badge: '/notification-logo.png',
    data: { url },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  const url = target.origin === self.location.origin ? target.href : self.location.origin

  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
    if (existing) {
      return existing.navigate(url).then(() => existing.focus())
    }
    return self.clients.openWindow(url)
  }))
})
