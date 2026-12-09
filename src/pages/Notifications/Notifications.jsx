import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import logo from '../../assets/logo.png'
import ProfilePageShell from '../Profile/ProfilePageShell.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { apiRequest, apiRequestAll } from '../../utils/api.js'
import { formatDateTime } from '../../utils/dateTime.js'
import styles from './Notifications.module.css'
import profileStyles from '../Profile/Profile.module.css'

function Notifications() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const isAdmin = user?.roles?.some((role) => role === 'admin' || role === 'super_admin')
  const unreadCount = notifications.filter((item) => !item.read_at).length

  useEffect(() => {
    let active = true

    apiRequestAll('/notifications')
      .then((records) => {
        if (active) {
          setNotifications(records)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Notifications could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, reloadKey])

  const markAllRead = async () => {
    setMarkingAllRead(true)
    setError('')
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' })
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || readAt })))
    } catch (requestError) {
      setError(requestError.message || 'Notifications could not be marked as read.')
    } finally {
      setMarkingAllRead(false)
    }
  }

  const openNotification = async (item) => {
    setError('')
    if (!item.read_at) {
      setBusyId(item.id)
      try {
        await apiRequest(`/notifications/${item.id}/read`, { method: 'PATCH' })
        setNotifications((current) => current.map((notification) =>
          notification.id === item.id
            ? { ...notification, read_at: new Date().toISOString() }
            : notification,
        ))
      } catch (requestError) {
        setError(requestError.message || 'Notification could not be marked as read.')
        setBusyId(null)
        return
      }
      setBusyId(null)
    }

    if (item.resource_type === 'order' || item.resource_type === 'checkout_order') {
      const sourceQuery = item.resource_type === 'checkout_order' ? '?source=checkout' : ''
      navigate(`${isAdmin ? '/admin/orders' : '/order'}/${item.resource_id}${sourceQuery}`)
      return
    }
    navigate(isAdmin ? '/admin/orders' : '/profile')
  }

  return (
    <ProfilePageShell
      active="notifications"
      title="Notifications"
      description="Your account, order, and service updates in one place."
      mobileApp
    >
      <section className={profileStyles.informationCard} aria-labelledby="notifications-title">
        <div className={`${profileStyles.sectionHeading} ${styles.heading}`}>
          <div>
            <h2 id="notifications-title">All Notifications</h2>
            <p>{unreadCount ? `${unreadCount} unread` : 'You’re all caught up.'}</p>
          </div>
          {unreadCount > 0 && (
            <button
              className={profileStyles.viewAllButton}
              type="button"
              onClick={markAllRead}
              disabled={markingAllRead}
            >
              {markingAllRead ? 'Marking…' : 'Mark all read'}
            </button>
          )}
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {loading ? (
          <p className={styles.state} role="status">Loading notifications…</p>
        ) : notifications.length === 0 && !error ? (
          <div className={styles.state}>
            <h3>No notifications yet</h3>
            <p>Updates about your orders and account will appear here.</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {notifications.map((item) => (
              <li key={item.id}>
                <button
                  className={`${styles.item} ${item.read_at ? '' : styles.unread}`}
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => openNotification(item)}
                >
                  <span className={styles.brandLine}>
                    <img src={logo} alt="" />
                    <strong>The Taste Bud by Joy</strong>
                    <span className={item.read_at ? styles.readStatus : styles.unreadStatus}>
                      {item.read_at ? 'Read' : 'Unread'}
                    </span>
                  </span>
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.body}>{item.body}</span>
                  {isAdmin && item.actor_name && (
                    <span className={styles.actor}>
                      <span className={styles.role}>{item.actor_role || 'customer'}</span>
                      <strong>{item.actor_name}</strong>
                      <span>{item.actor_email}</span>
                      {item.actor_order_number && <span>Order {item.actor_order_number}</span>}
                      {item.actor_ip_hash && <small>IP fingerprint: {item.actor_ip_hash.slice(0, 12)}</small>}
                    </span>
                  )}
                  <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && !loading && notifications.length === 0 && (
          <button
            className={styles.retry}
            type="button"
            onClick={() => {
              setLoading(true)
              setError('')
              setReloadKey((key) => key + 1)
            }}
          >
            Try again
          </button>
        )}
      </section>
    </ProfilePageShell>
  )
}

export default Notifications
