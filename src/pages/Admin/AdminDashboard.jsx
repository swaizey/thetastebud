import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './AdminDashboard.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'

const orderStatusCards = [
  { label: 'Pending', status: 'pending', icon: 'clock', color: 'peach' },
  { label: 'Confirmed', status: 'confirmed', icon: 'check', color: 'green' },
  { label: 'Preparing', status: 'preparing', icon: 'chef', color: 'blue' },
  { label: 'Ready / on the way', statuses: ['ready_for_pickup', 'on_the_way'], icon: 'delivery', color: 'green' },
  { label: 'Delivered', status: 'delivered', icon: 'check', color: 'green' },
  { label: 'Cancelled', status: 'cancelled', icon: 'close', color: 'red' },
]

function formatCurrency(minor, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100)
}

function getDateString(date) {
  return date.toISOString().slice(0, 10)
}

function getSalesChartData(report, period) {
  const amounts = new Map(report.map(({ day, gross_minor }) => [day, Number(gross_minor || 0) / 100]))
  const today = new Date()
  const buckets = []

  if (period === 'weekly') {
    for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
      const date = new Date(today)
      date.setUTCDate(date.getUTCDate() - daysAgo)
      const key = getDateString(date)
      buckets.push({
        day: date.toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'UTC' }),
        value: amounts.get(key) || 0,
      })
    }
  } else {
    const weeksInMonth = Math.ceil(today.getUTCDate() / 7)
    for (let week = 0; week < weeksInMonth; week += 1) {
      buckets.push({ day: `Wk ${week + 1}`, value: 0 })
    }
    report.forEach(({ day, gross_minor }) => {
      const week = Math.floor((Number(day.slice(8, 10)) - 1) / 7)
      if (buckets[week]) buckets[week].value += Number(gross_minor || 0) / 100
    })
  }

  const maximum = Math.max(1, ...buckets.map(({ value }) => value))
  return buckets.map(({ day, value }) => ({
    day,
    height: Math.max(3, Math.round((value / maximum) * 100)),
  }))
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

function timeSince(date) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 3_600_000))
  if (hours < 1) return 'Just now'
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function DashboardIcon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.5V20" /></>,
    cart: <><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    menu: <><path d="M3 11h18l-2 9H5zM5 11l2-7h10l2 7M8 15h.01M12 15h.01M16 15h.01" /></>,
    sales: <><path d="M4 20V11h4v9M10 20V5h4v15M16 20V8h4v12" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" /></>,
    naira: <><path d="M7 4v16M17 4v16M7 8h10M7 16h10M7 4l10 16" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    chef: <><path d="M6 12a4 4 0 1 1 3-6.8A4 4 0 1 1 15 6a4 4 0 1 1 3 6H6ZM6 12v8h12v-8M9 15h6" /></>,
    delivery: <><path d="M3 6h12v11H3zM15 10h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    close: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    trend: <><path d="m3 17 6-6 4 4 8-9M15 6h6v6" /></>,
    document: <><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function AdminDashboard() {
  const [period, setPeriod] = useState('weekly')
  const [dashboard, setDashboard] = useState(null)
  const [orders, setOrders] = useState([])
  const [menuItems, setMenuItems] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchDashboardData = useCallback(async () => {
    const today = new Date()
    const from = new Date(today)
    if (period === 'weekly') from.setUTCDate(from.getUTCDate() - 6)
    else from.setUTCDate(1)
    const params = `?from=${getDateString(from)}&to=${getDateString(today)}`
    const [dashboardResponse, orderRecords, menuRecords, salesResponse] = await Promise.all([
      apiRequest('/admin/dashboard'),
      apiRequestAll('/admin/orders'),
      apiRequestAll('/menu/items'),
      apiRequest(`/admin/reports/sales${params}`),
    ])
    return {
      dashboard: dashboardResponse.data,
      orders: orderRecords,
      menuItems: menuRecords,
      sales: getSalesChartData(salesResponse.data, period),
    }
  }, [period])

  useEffect(() => {
    let active = true
    fetchDashboardData()
      .then((result) => {
        if (!active) return
        setDashboard(result.dashboard)
        setOrders(result.orders)
        setMenuItems(result.menuItems)
        setSales(result.sales)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load current dashboard data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchDashboardData])

  const refreshDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchDashboardData()
      setDashboard(result.dashboard)
      setOrders(result.orders)
      setMenuItems(result.menuItems)
      setSales(result.sales)
    } catch (requestError) {
      setError(requestError.message || 'Unable to load current dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  const metrics = dashboard ? [
    { label: 'Active Users', value: Number(dashboard.activeUsers).toLocaleString('en-NG'), icon: 'users', color: 'peach', id: 'users' },
    { label: 'Total Orders', value: Number(dashboard.orders?.total || 0).toLocaleString('en-NG'), icon: 'cart', color: 'green' },
    { label: 'Confirmed Sales (30d)', value: formatCurrency(dashboard.confirmedSales30d?.total_minor, dashboard.currency), icon: 'naira', color: 'yellow' },
    { label: 'Outstanding Payments', value: Number(dashboard.outstandingPayments || 0).toLocaleString('en-NG'), icon: 'document', color: 'pink' },
  ] : []
  const orderStatuses = orderStatusCards.map((card) => ({
    ...card,
    value: orders.filter((order) => card.statuses
      ? card.statuses.includes(order.status)
      : order.status === card.status).length.toLocaleString('en-NG'),
  }))
  const topMenuItems = [...menuItems]
    .sort((first, second) => Number(second.order_count) - Number(first.order_count))
    .slice(0, 3)
  const recentOrders = orders.slice(0, 4)

  return (
    <main className={styles.dashboardContent} id="dashboard" aria-label="Dashboard overview">
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading current production data…</p>}
      <div className={styles.dashboardToolbar}>
        <button
          className={styles.refreshButton}
          type="button"
          onClick={refreshDashboard}
          disabled={loading}
          aria-label="Refresh dashboard data"
          title="Refresh dashboard data"
        >
          <DashboardIcon name="refresh" />
        </button>
      </div>
      <section className={styles.metrics} aria-label="Key metrics">
          {metrics.map(({ label, value, icon, color, id }) => (
            <article className={styles.metricCard} id={id} key={label}>
              <span className={`${styles.metricIcon} ${styles[color]}`}>
                <DashboardIcon name={icon} />
              </span>
              <strong>{value}</strong>
              <span>{label}</span>
              <DashboardIcon name={icon === 'users' ? 'users' : icon === 'cart' ? 'cart' : icon} />
            </article>
          ))}
      </section>

        <div className={styles.middleGrid}>
          <section className={`${styles.panel} ${styles.ordersPanel}`} id="orders-status" aria-labelledby="orders-title">
            <div className={styles.panelHeading}>
              <h2 id="orders-title"><DashboardIcon name="cart" /> Orders Status</h2>
              <Link to="/admin/orders">View All <DashboardIcon name="arrow" /></Link>
            </div>
            <div className={styles.statusGrid}>
              {orderStatuses.map(({ label, value, icon, color }) => (
                <article className={styles.statusCard} key={label}>
                  <span className={`${styles.statusIcon} ${styles[color]}`}>
                    <DashboardIcon name={icon} />
                  </span>
                  <div><strong>{value}</strong><span>{label}</span></div>
                </article>
              ))}
            </div>
          </section>

          <section className={`${styles.panel} ${styles.salesPanel}`} id="sales-overview" aria-labelledby="sales-title">
            <div className={styles.panelHeading}>
              <h2 id="sales-title"><DashboardIcon name="sales" /> Sales Overview</h2>
              <div className={styles.periodToggle} aria-label="Sales chart period">
                {['weekly', 'monthly'].map((option) => (
                  <button
                    className={period === option ? styles.periodActive : ''}
                    key={option}
                    type="button"
                    aria-pressed={period === option}
                    onClick={() => setPeriod(option)}
                  >
                    {option[0].toUpperCase() + option.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div
              className={styles.chart}
              role="img"
              aria-label={`${period} sales overview: ${sales.map(({ day }) => day).join(', ')}`}
            >
              <div className={styles.chartGrid}>
                {sales.map(({ day, height }) => (
                  <div className={styles.barGroup} key={day}>
                    <span className={styles.bar} style={{ height: `${height}%` }} />
                    <span className={styles.barLabel}>{day}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className={styles.bottomGrid}>
          <section className={`${styles.panel} ${styles.menuPanel}`} id="menu-management" aria-labelledby="menu-title">
            <div className={styles.panelHeading}>
              <h2 id="menu-title"><DashboardIcon name="menu" /> Menu Management</h2>
              <Link to="/admin/menu">View All <DashboardIcon name="arrow" /></Link>
            </div>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr><th>Image</th><th>Title</th><th>Price</th><th>Orders</th><th>Visibility</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {topMenuItems.map((item) => (
                    <tr key={item.id}>
                      <td>{item.image_url
                        ? <img className={styles.dishImage} src={item.image_url} alt="" />
                        : <span className={styles.dishImage} aria-hidden="true" />}</td>
                      <td className={styles.dishName}>{item.name}</td>
                      <td><strong>{formatCurrency(item.price_minor, dashboard?.currency)}</strong></td>
                      <td>{Number(item.order_count || 0).toLocaleString('en-NG')}</td>
                      <td>{item.is_published ? 'Published' : 'Unpublished'}</td>
                      <td><Link className={styles.moreButton} to="/admin/menu" aria-label={`Manage ${item.name}`}><DashboardIcon name="more" /></Link></td>
                    </tr>
                  ))}
                  {!loading && topMenuItems.length === 0 && <tr><td colSpan="6">No menu items found.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${styles.panel} ${styles.recentPanel}`} id="recent-orders" aria-labelledby="recent-title">
            <div className={styles.panelHeading}>
              <h2 id="recent-title"><DashboardIcon name="document" /> Recent Orders</h2>
              <Link to="/admin/orders">View All <DashboardIcon name="arrow" /></Link>
            </div>
            <ul className={styles.recentList}>
              {recentOrders.map((order) => {
                const customer = order.customer_name || 'Customer'
                const status = orderStatusLabel(order.status)
                return <li className={styles.recentOrder} key={order.id}>
                  <span className={styles.recentAvatarFallback} aria-hidden="true">
                    {customer.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                  </span>
                  <div className={styles.customerInfo}>
                    <strong>{customer}</strong>
                    <span>#{order.order_number}</span>
                  </div>
                  <span className={`${styles.orderBadge} ${styles[`badge${status.replaceAll(' ', '')}`]}`}>{status}</span>
                  <time>{timeSince(order.created_at)}</time>
                </li>
              })}
              {!loading && recentOrders.length === 0 && <li>No recent orders found.</li>}
            </ul>
          </section>
        </div>
    </main>
  )
}

export default AdminDashboard
