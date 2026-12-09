import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import logo from '../assets/logo.png'
import { useAuth } from '../context/AuthContext.jsx'
import { usePushNotifications } from '../hooks/usePushNotifications.js'
import { apiRequest } from '../utils/api.js'
import { formatDateTime } from '../utils/dateTime.js'
import styles from './NotificationBell.module.css'

function NotificationIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  )
}

function NotificationBell({
  admin = false,
  home = false,
  menu = false,
  profile = false,
  cart = false,
  messages = false,
  inline = false,
  navRelative = false,
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const {
    supported: pushSupported,
    subscribed: pushSubscribed,
    busy: pushBusy,
    loading: pushLoading,
    message: pushMessage,
    toggle: togglePushNotifications,
  } = usePushNotifications(
    admin ? '/admin/push/config' : '/push/config',
    admin ? '/admin/push/subscriptions' : '/push/subscriptions',
  )
  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadedUserId, setLoadedUserId] = useState(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const menuId = `notifications-${user?.id || 'guest'}`

  useEffect(() => {
    if (!user) return undefined

    let active = true
    const loadNotifications = async () => {
      try {
        const response = await apiRequest('/notifications?limit=20')
        if (!Array.isArray(response.data)) throw new TypeError('Notifications response must be an array.')
        if (active) {
          setNotifications(response.data)
          setUnreadCount(Number(response.meta?.unreadCount || 0))
          setLoadedUserId(user.id)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Notifications could not be loaded.')
      }
    }

    loadNotifications()
    const timer = window.setInterval(loadNotifications, 30_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [user])

  useEffect(() => {
    if (!open) return undefined
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    const previousPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `calc(${window.getComputedStyle(document.body).paddingRight} + ${scrollbarWidth}px)`
    }
    panelRef.current?.focus()
    document.body.style.overflow = 'hidden'

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return

      const focusable = [...panelRef.current.querySelectorAll('button:not(:disabled), a[href]')]
      if (focusable.length === 0) {
        event.preventDefault()
        panelRef.current.focus()
      } else if (document.activeElement === panelRef.current) {
        event.preventDefault()
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus()
      } else if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault()
        focusable[focusable.length - 1].focus()
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault()
        focusable[0].focus()
      } else if (!panelRef.current.contains(document.activeElement)) {
        event.preventDefault()
        focusable[0].focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPaddingRight
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [open])

  if (!user) return null

  const currentUserNotifications = loadedUserId === user.id ? notifications : []
  const currentUnreadCount = loadedUserId === user.id ? unreadCount : 0
  const unreadNotifications = currentUserNotifications.filter((item) => !item.read_at)

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' })
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || readAt })))
      setUnreadCount(0)
      setError('')
    } catch (requestError) {
      setError(requestError.message || 'Notifications could not be marked as read.')
    }
  }

  const openNotification = async (item) => {
    if (!item.read_at) {
      try {
        await apiRequest(`/notifications/${item.id}/read`, { method: 'PATCH' })
        setNotifications((current) => current.map((notification) =>
          notification.id === item.id
            ? { ...notification, read_at: new Date().toISOString() }
            : notification,
        ))
        setUnreadCount((count) => Math.max(count - 1, 0))
      } catch (requestError) {
        setError(requestError.message || 'Notification could not be marked as read.')
        return
      }
    }

    setOpen(false)
    if (item.resource_type === 'order' || item.resource_type === 'checkout_order') {
      const sourceQuery = item.resource_type === 'checkout_order' ? '?source=checkout' : ''
      const destination = admin
        ? `/admin/orders/${item.resource_id}${sourceQuery}`
        : `/order/${item.resource_id}${sourceQuery}`
      navigate(destination)
      return
    }
    navigate(admin ? '/admin/orders' : '/profile')
  }

  const notificationPanel = open && createPortal(
    <div className={styles.overlay}>
      <button
        className={styles.backdrop}
        type="button"
        aria-label="Close notifications"
        onClick={() => setOpen(false)}
      />
      <section
        className={styles.panel}
        id={menuId}
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        tabIndex={-1}
      >
        <header className={styles.panelHeader}>
          <div>
            <h2>Notifications</h2>
            <p>{admin ? 'Admin alerts are always available here.' : 'Updates from your account and orders.'}</p>
          </div>
          {currentUnreadCount > 0 && (
            <button className={styles.markAll} type="button" onClick={markAllRead}>Mark all read</button>
          )}
        </header>
        <div className={styles.pushSettings}>
          <div>
            <strong>Browser notifications</strong>
            <p>{admin
              ? 'Receive new order alerts on this device. Admin in-app alerts cannot be disabled.'
              : 'Receive order updates on this device, even when the site is closed.'}</p>
          </div>
          {admin && pushSubscribed ? (
            <span className={styles.pushEnabled}>Enabled</span>
          ) : (
            <button
              className={styles.pushToggle}
              type="button"
              disabled={!pushSupported || pushBusy || pushLoading}
              aria-pressed={pushSubscribed}
              onClick={togglePushNotifications}
            >
              {pushBusy
                ? 'Updating…'
                : pushLoading
                  ? 'Checking…'
                  : pushSubscribed
                    ? 'Disable'
                    : 'Enable'}
            </button>
          )}
        </div>
        {!pushSupported && <p className={styles.pushMessage} role="status">Browser notifications are not supported here.</p>}
        {pushMessage && <p className={styles.pushMessage} role="status">{pushMessage}</p>}
        {error && <p className={styles.error} role="status">{error}</p>}
        {unreadNotifications.length === 0 && !error ? (
          <p className={styles.empty}>You’re all caught up.</p>
        ) : (
          <ul className={styles.list}>
            {unreadNotifications.map((item) => (
              <li key={item.id}>
                <button
                  className={`${styles.item} ${item.read_at ? '' : styles.unread}`}
                  type="button"
                  onClick={() => openNotification(item)}
                >
                  <span className={styles.brandLine}>
                    <img src={logo} alt="" />
                    <strong>The Taste Bud by Joy</strong>
                    {!item.read_at && <span className={styles.unreadDot} aria-label="Unread" />}
                  </span>
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.body}>{item.body}</span>
                  {admin && item.actor_name && (
                    <span className={styles.actor}>
                      <span className={styles.role}>{item.actor_role || 'customer'}</span>
                      <strong>{item.actor_name}</strong>
                      <span>{item.actor_email}</span>
                      {item.actor_order_number && <span>Order {item.actor_order_number}</span>}
                      {item.actor_ip_hash && <small>IP fingerprint: {item.actor_ip_hash.slice(0, 12)}</small>}
                    </span>
                  )}
                  <time dateTime={item.created_at}>
                    {formatDateTime(item.created_at)}
                  </time>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link className={styles.viewAll} to="/notifications" onClick={() => setOpen(false)}>
          View all notifications
        </Link>
      </section>
    </div>,
    document.body,
  )

  return (
    <>
      <div className={`${styles.root} ${admin ? styles.admin : ''} ${home ? styles.home : ''} ${menu ? styles.menu : ''} ${profile ? styles.profile : ''} ${cart ? styles.cart : ''} ${messages ? styles.messages : ''} ${inline ? styles.inline : ''} ${navRelative ? styles.navRelative : ''}`} ref={rootRef}>
        <button
          className={`${styles.trigger} ${currentUnreadCount > 0 ? styles.hasUnread : ''}`}
          type="button"
          aria-label={`Notifications${currentUnreadCount ? `, ${currentUnreadCount} unread` : ''}`}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((current) => !current)}
        >
          <NotificationIcon />
          {currentUnreadCount > 0 && (
            <span className={styles.count} aria-hidden="true">{currentUnreadCount > 9 ? '9+' : currentUnreadCount}</span>
          )}
        </button>
      </div>
      {notificationPanel}
    </>
  )
}

export default NotificationBell
