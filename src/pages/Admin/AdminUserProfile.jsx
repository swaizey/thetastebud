import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import styles from './AdminUserProfile.module.css'
import { apiRequest } from '../../utils/api'
import { formatDateTime } from '../../utils/dateTime.js'
import { useAuth } from '../../context/AuthContext.jsx'
import PasswordStrength from '../../components/PasswordStrength.jsx'
import { isPasswordStrongEnough } from '../../utils/passwordPolicy.js'

function ProfileIcon({ name }) {
  const paths = {
    chart: <><path d="M4 19V10h4v9M10 19V5h4v14M16 19V8h4v11" /><path d="M3 21h18" /></>,
    cart: <><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    close: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>,
    phone: <path d="M7 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-2l-5-2-2 3a14 14 0 0 1-7-7l3-2-3-5Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
    wallet: <><rect x="3" y="6" width="18" height="15" rx="2" /><path d="M3 9h18M16 14h2" /><path d="M6 6V4a1 1 0 0 1 1-1h12" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    home: <><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
    edit: <><path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
    arrow: <><path d="M4 12h15M13 6l6 6-6 6" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
  }

  return <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

function formatAmount(minor, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100)
}

function orderStatusLabel(status) {
  return ({
    pending: 'Pending',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready_for_pickup: 'Ready',
    on_the_way: 'On the Way',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  })[status] || status
}

function AdminUserProfile() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const { user: adminUser, refreshUser } = useAuth()
  const [user, setUser] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetPassword, setResetPassword] = useState('')
  const [resetConfirmation, setResetConfirmation] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')
  const [resetBusy, setResetBusy] = useState(false)

  const fetchProfile = useCallback(async () => {
    const [profileResponse, orderResponse] = await Promise.all([
      apiRequest(`/admin/users/${userId}`),
      apiRequest(`/admin/users/${userId}/orders`),
    ])
    const record = profileResponse.data
    return {
      user: {
        ...record,
        name: record.full_name,
        phone: record.phone || '—',
        avatar: record.avatar_url,
        authProvider: record.auth_provider,
        isActive: Number(record.is_active) === 1,
        status: Number(record.is_active) === 1 ? 'Active' : 'Inactive',
        joinDate: formatDateTime(record.created_at, { includeTime: false }),
        roles: record.roles.map(({ role_name }) => role_name),
        totalOrders: Number(record.orderSummary?.order_count || 0),
      },
      orders: orderResponse.data,
    }
  }, [userId])

  useEffect(() => {
    let active = true
    fetchProfile()
      .then((result) => {
        if (!active) return
        setUser(result.user)
        setOrders(result.orders)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load this user profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchProfile])

  const refreshProfile = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchProfile()
      setUser(result.user)
      setOrders(result.orders)
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this user profile.')
    } finally {
      setLoading(false)
    }
  }

  const updateActiveStatus = async () => {
    if (!user) return
    setBusy(true)
    setError('')
    try {
      await apiRequest(`/admin/users/${user.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !user.isActive }),
      })
      await refreshProfile()
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this user.')
    } finally {
      setBusy(false)
    }
  }

  const openPasswordReset = () => {
    setResetPassword('')
    setResetConfirmation('')
    setResetError('')
    setResetSuccess('')
    setResetOpen(true)
  }

  const submitPasswordReset = async (event) => {
    event.preventDefault()
    setResetError('')
    const isAdminUser = user.roles.some((role) => role === 'admin' || role === 'super_admin')
    if (!isPasswordStrongEnough(resetPassword, { admin: isAdminUser })) {
      setResetError(isAdminUser
        ? 'Use 8–128 characters, including an uppercase letter, a number, and a special character.'
        : 'Use at least 5 characters, including a number and a special character.')
      return
    }
    if (resetPassword !== resetConfirmation) {
      setResetError('Passwords do not match.')
      return
    }

    setResetBusy(true)
    try {
      await apiRequest(`/admin/users/${user.id}/password-reset`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetPassword }),
      })
      setResetOpen(false)
      setResetPassword('')
      setResetConfirmation('')
      setResetSuccess('Temporary password set. The user must change it at their next sign-in.')
      if (user.id === adminUser?.id) await refreshUser()
    } catch (requestError) {
      setResetError(requestError.message || 'Unable to reset this user’s password.')
    } finally {
      setResetBusy(false)
    }
  }

  if (loading) {
    return <main className={styles.profilePage}><p role="status">Loading current production user data…</p></main>
  }
  if (error || !user) {
    return <main className={styles.profilePage}><p role="alert">{error || 'User was not found.'}</p></main>
  }

  const summary = user.orderSummary || {}
  const recentOrders = orders.slice(0, 5)
  const addresses = user.addresses || []
  const initials = user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()

  return (
    <main className={styles.profilePage}>
      {error && <p role="alert">{error}</p>}
      <section className={styles.profileCard} aria-label={`${user.name} customer profile`}>
        <div className={styles.avatarWrap}>
          {user.avatar
            ? <img className={styles.avatar} src={user.avatar} alt="" />
            : <span className={styles.avatarFallback} aria-label={`${user.name} avatar`}>{initials}</span>}
        </div>
        <h2>{user.name}</h2>
        <div className={styles.customerIdentity}>
          <strong>#{user.id}</strong>
          <span className={`${styles.statusBadge} ${user.isActive ? styles.statusActive : styles.statusBlocked}`}>
            <span />{user.status}
          </span>
        </div>

        <dl className={styles.contactDetails}>
          <div><dt><ProfileIcon name="phone" /><span className={styles.srOnly}>Phone</span></dt><dd>{user.phone}</dd></div>
          <div><dt><ProfileIcon name="mail" /><span className={styles.srOnly}>Email</span></dt><dd>{user.email}</dd></div>
          <div><dt><ProfileIcon name="lock" /><span className={styles.srOnly}>Sign-in method</span></dt><dd>{user.authProvider === 'google' ? 'Google sign-in' : 'Email and password'}</dd></div>
          <div><dt><ProfileIcon name="calendar" /><span className={styles.srOnly}>Joined</span></dt><dd>Joined: {user.joinDate}</dd></div>
        </dl>

        <div className={styles.profileStats}>
          <div><span className={`${styles.statIcon} ${styles.peach}`}><ProfileIcon name="cart" /></span><span>Total Orders<strong>{user.totalOrders.toLocaleString('en-NG')}</strong></span></div>
          <div><span className={`${styles.statIcon} ${styles.orange}`}><ProfileIcon name="star" /></span><span>Roles<strong>{user.roles.join(', ') || 'customer'}</strong></span></div>
          <div><span className={`${styles.statIcon} ${styles.red}`}><ProfileIcon name="wallet" /></span><span>Total Spent<strong>{formatAmount(summary.total_spent_minor)}</strong></span></div>
        </div>

        <div className={styles.profileActions}>
          {adminUser?.roles?.includes('super_admin') && user.authProvider === 'credentials' && (
            <button className={styles.resetButton} type="button" onClick={openPasswordReset} disabled={resetBusy}>
              <ProfileIcon name="lock" />Reset Password
            </button>
          )}
          <button className={styles.blockButton} type="button" onClick={updateActiveStatus} disabled={busy}>
            <ProfileIcon name="lock" /> {busy ? 'Updating…' : user.isActive ? 'Deactivate User' : 'Activate User'}
          </button>
          {resetSuccess && <p className={styles.formSuccess} role="status">{resetSuccess}</p>}
          {user.authProvider === 'google' && (
            <p className={styles.googleAuthNotice}>This account uses Google sign-in. Its password is managed by Google.</p>
          )}
        </div>
      </section>

      <div className={styles.profileDetails}>
        <section className={styles.panel} aria-labelledby="order-summary-title">
          <h2 className={styles.panelTitle} id="order-summary-title"><ProfileIcon name="chart" />Order Summary</h2>
          <div className={styles.summaryGrid}>
            <article className={styles.summaryCard}><span className={`${styles.summaryIcon} ${styles.peach}`}><ProfileIcon name="cart" /></span><strong>{user.totalOrders}</strong><span>Total Orders</span></article>
            <article className={styles.summaryCard}><span className={`${styles.summaryIcon} ${styles.green}`}><ProfileIcon name="check" /></span><strong>{Number(summary.delivered_count || 0)}</strong><span>Delivered</span></article>
            <article className={styles.summaryCard}><span className={`${styles.summaryIcon} ${styles.yellow}`}><ProfileIcon name="clock" /></span><strong>{Number(summary.active_count || 0)}</strong><span>Active</span></article>
            <article className={styles.summaryCard}><span className={`${styles.summaryIcon} ${styles.pink}`}><ProfileIcon name="close" /></span><strong>{Number(summary.cancelled_count || 0)}</strong><span>Cancelled</span></article>
          </div>
        </section>

        <section className={`${styles.panel} ${styles.orderPanel}`} aria-labelledby="order-history-title">
          <div className={styles.panelTitleRow}>
            <h2 className={styles.panelTitle} id="order-history-title"><ProfileIcon name="clock" />Order History</h2>
            <button type="button" className={styles.viewAllButton} onClick={() => navigate('/admin/orders')}>View All <ProfileIcon name="arrow" /></button>
          </div>
          <div className={styles.orderTableWrap}>
            <table className={styles.orderTable}>
              <thead><tr><th scope="col">Order ID</th><th scope="col">Items</th><th scope="col">Amount</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
              <tbody>
                {recentOrders.map((order) => {
                  const status = orderStatusLabel(order.status)
                  const date = new Date(order.created_at)
                  return <tr key={order.id}>
                    <td><strong>#{order.order_number}</strong></td>
                    <td><span className={styles.orderItem}>{order.item_names || `${order.item_count} items`}</span></td>
                    <td>{formatAmount(order.total_minor)}</td>
                    <td><time className={styles.orderDate}>{formatDateTime(date)}</time></td>
                    <td><span className={`${styles.orderStatus} ${styles[`order${status.replaceAll(' ', '')}`]}`}><span />{status}</span></td>
                    <td><button className={styles.viewOrderButton} type="button" aria-label={`View order ${order.order_number}`} onClick={() => navigate(`/admin/orders/${order.id}`)}><ProfileIcon name="eye" /></button></td>
                  </tr>
                })}
                {recentOrders.length === 0 && <tr><td colSpan="6">No orders found for this user.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${styles.panel} ${styles.addressPanel}`} aria-labelledby="addresses-title">
          <div className={styles.addressHeading}>
            <h2 className={styles.panelTitle} id="addresses-title"><ProfileIcon name="pin" />Delivery Addresses</h2>
            <button type="button" className={styles.manageAddressButton} onClick={refreshProfile} disabled={loading}>
              Refresh Profile <ProfileIcon name="arrow" />
            </button>
          </div>
          {addresses.length > 0
            ? addresses.map((address) => (
              <div className={styles.address} id={address.is_default ? 'customer-address' : undefined} key={address.id}>
                <ProfileIcon name="home" />
                <p><strong>{address.label || 'Saved address'}</strong><br />{[address.address_line, address.city, address.region].filter(Boolean).join(', ')}</p>
              </div>
            ))
            : <div className={styles.address}><ProfileIcon name="home" /><p>No saved delivery addresses.</p></div>}
        </section>
      </div>
      {resetOpen && (
        <div className={styles.modalBackdrop}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-reset-title"
          >
            <div className={styles.modalHeading}>
              <h2 id="password-reset-title">Set a temporary password</h2>
              <button type="button" aria-label="Close password reset" onClick={() => setResetOpen(false)} disabled={resetBusy}>
                <ProfileIcon name="close" />
              </button>
            </div>
            <form className={styles.editForm} onSubmit={submitPasswordReset}>
              <p className={styles.modalDescription}>
                Share this temporary password with the user securely. They must choose a new password at their next sign-in. No email will be sent.
              </p>
              <label>
                Temporary password
                <input
                  autoFocus
                  type="password"
                  autoComplete="new-password"
                  minLength={user.roles.some((role) => role === 'admin' || role === 'super_admin') ? 8 : 5}
                  maxLength={128}
                  required
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                />
              </label>
              <PasswordStrength
                password={resetPassword}
                admin={user.roles.some((role) => role === 'admin' || role === 'super_admin')}
              />
              <label>
                Confirm temporary password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={user.roles.some((role) => role === 'admin' || role === 'super_admin') ? 8 : 5}
                  maxLength={128}
                  required
                  value={resetConfirmation}
                  onChange={(event) => setResetConfirmation(event.target.value)}
                />
              </label>
              {resetError && <p className={styles.formError} role="alert">{resetError}</p>}
              <div className={styles.modalActions}>
                <button className={styles.cancelButton} type="button" onClick={() => setResetOpen(false)} disabled={resetBusy}>Cancel</button>
                <button className={styles.saveButton} type="submit" disabled={resetBusy}>
                  {resetBusy ? 'Resetting…' : 'Reset Password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default AdminUserProfile
