import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../utils/api.js'

function isSupported() {
  return 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
}

function decodeApplicationServerKey(publicKey) {
  const padding = '='.repeat((4 - (publicKey.length % 4)) % 4)
  const binaryKey = atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + padding)
  return Uint8Array.from(binaryKey, (character) => character.charCodeAt(0))
}

export function usePushNotifications(configPath, subscriptionsPath, enabled = true) {
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const supported = isSupported()

  useEffect(() => {
    let active = true
    if (!enabled || !supported) return () => { active = false }

    const loadStatus = async () => {
      setLoading(true)
      try {
        const registration = await navigator.serviceWorker.register('/service-worker.js')
        const subscription = await registration.pushManager.getSubscription()
        if (!subscription) {
          if (active) setSubscribed(false)
          return
        }
        const endpoint = encodeURIComponent(subscription.endpoint)
        const { data } = await apiRequest(`${subscriptionsPath}?endpoint=${endpoint}`)
        if (active) setSubscribed(Boolean(data.subscribed))
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : 'Notification settings could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadStatus()

    return () => { active = false }
  }, [enabled, subscriptionsPath, supported])

  const toggle = useCallback(async () => {
    setBusy(true)
    setMessage('')
    try {
      if (subscribed) {
        const registration = await navigator.serviceWorker.register('/service-worker.js')
        const subscription = await registration.pushManager.getSubscription()
        if (subscription) {
          await apiRequest(subscriptionsPath, {
            method: 'DELETE',
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          })
        }
        setSubscribed(false)
        setMessage('Notifications are disabled on this browser.')
        return
      }

      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setMessage(permission === 'denied'
          ? 'Notifications are blocked by your browser. Change this site’s notification permission in browser settings.'
          : 'Allow notifications in your browser to receive updates.')
        return
      }

      const registration = await navigator.serviceWorker.register('/service-worker.js')
      const { data: { publicKey } } = await apiRequest(configPath)
      const applicationServerKey = decodeApplicationServerKey(publicKey)
      const subscription = await registration.pushManager.getSubscription()
        || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
      await apiRequest(subscriptionsPath, {
        method: 'PUT',
        body: JSON.stringify(subscription.toJSON()),
      })
      setSubscribed(true)
      setMessage('This browser will receive notifications.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update notification settings.')
    } finally {
      setBusy(false)
    }
  }, [configPath, subscribed, subscriptionsPath])

  return { supported, subscribed, busy, loading, message, toggle }
}
