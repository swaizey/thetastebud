self.addEventListener('push', (event) => {
  const payload = event.data ? event.data.json() : {}
  const targetUrl = new URL(payload.url || '/', self.location.origin)
  const url = targetUrl.origin === self.location.origin ? targetUrl.href : self.location.origin
  const orderPath = targetUrl.origin === self.location.origin
    && /^\/order\/[^/]+$/.test(targetUrl.pathname)
    ? targetUrl.pathname
    : null
  const conversationPath = targetUrl.origin === self.location.origin
    && (/^\/messages\/[^/]+$/.test(targetUrl.pathname)
      || /^\/admin\/messages\/[^/]+$/.test(targetUrl.pathname))
    ? targetUrl.pathname
    : null
  const notifyOpenOrderPages = orderPath
    ? self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        const clientUrl = new URL(client.url)
        if (clientUrl.origin === self.location.origin
          && (clientUrl.pathname === '/order' || clientUrl.pathname === orderPath)) {
          client.postMessage({ type: 'order-updated' })
        }
      })
    })
    : Promise.resolve()
  const notifyOpenConversationPages = conversationPath
    ? self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        const clientUrl = new URL(client.url)
        if (clientUrl.origin === self.location.origin && clientUrl.pathname === conversationPath) {
          client.postMessage({
            type: 'conversation-updated',
            conversationId: decodeURIComponent(conversationPath.split('/').pop()),
          })
        }
      })
    })
    : Promise.resolve()
  const title = payload.notificationTitle || 'The Taste Bud by Joy'
  const body = payload.notificationBody
    || [payload.title, payload.body].filter(Boolean).join(' — ')
    || 'You have a new update.'

  event.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body,
      tag: payload.tag || 'new-order',
      renotify: true,
      silent: false,
      vibrate: [200, 100, 200],
      icon: '/notification-logo.png',
      badge: '/notification-logo.png',
      data: { url },
    }),
    notifyOpenOrderPages,
    notifyOpenConversationPages,
  ]))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  const url = target.origin === self.location.origin ? target.href : self.location.origin

  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
    if (existing) {
      return existing.navigate(url)
        .then((navigatedClient) => (navigatedClient || existing).focus())
        .catch(() => self.clients.openWindow(url))
    }
    return self.clients.openWindow(url)
  }))
})
