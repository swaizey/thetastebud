self.addEventListener('push', (event) => {
  const payload = event.data ? event.data.json() : {}
  const targetUrl = new URL(payload.url || '/', self.location.origin)
  const url = targetUrl.origin === self.location.origin ? targetUrl.href : self.location.origin

  event.waitUntil(self.registration.showNotification(payload.title || 'New order received', {
    body: payload.body || 'A customer has placed a new order.',
    tag: payload.tag || 'new-order',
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
