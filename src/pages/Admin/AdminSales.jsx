import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import styles from './AdminSales.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'

function formatCurrency(minor, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100)
}

function dateString(date) {
  return date.toISOString().slice(0, 10)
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

function buildChartData(report, period) {
  const amounts = new Map(report.map(({ day, gross_minor }) => [day, Number(gross_minor || 0) / 100]))
  const today = new Date()
  const buckets = []

  if (period === 'weekly') {
    for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
      const date = new Date(today)
      date.setUTCDate(date.getUTCDate() - daysAgo)
      const key = dateString(date)
      buckets.push({
        label: date.toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'UTC' }),
        value: amounts.get(key) || 0,
      })
    }
  } else {
    const count = Math.ceil(today.getUTCDate() / 7)
    for (let week = 0; week < count; week += 1) buckets.push({ label: `Wk ${week + 1}`, value: 0 })
    report.forEach(({ day, gross_minor }) => {
      const week = Math.floor((Number(day.slice(8, 10)) - 1) / 7)
      if (buckets[week]) buckets[week].value += Number(gross_minor || 0) / 100
    })
  }
  return buckets
}

function SalesIcon({ name }) {
  const paths = {
    cart: <><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    orders: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.5V20" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    trophy: <><path d="M8 4h8v6a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 14v4M8 21h8M9 18h6" /></>,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function SalesChart({ period, data }) {
  const width = 1000
  const height = 190
  const left = 18
  const right = 982
  const top = 14
  const bottom = 158
  const chartData = data.length ? data : [{ label: '—', value: 0 }]
  const maxValue = Math.max(1, ...chartData.map(({ value }) => value))
  const points = chartData.map((item, index) => {
    const x = chartData.length === 1
      ? (left + right) / 2
      : left + (right - left) * index / (chartData.length - 1)
    const y = bottom - (bottom - top) * item.value / maxValue
    return { ...item, x, y }
  })
  const linePath = points.map(({ x, y }, index) =>
    `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`,
  ).join(' ')
  const areaPath = `${linePath} L ${right} ${bottom} L ${left} ${bottom} Z`

  const axisLabels = [1, 0.75, 0.5, 0.25, 0].map((fraction) => (
    new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 0 })
      .format(maxValue * fraction)
  ))

  return (
    <div className={styles.chart} role="img" aria-label={`${period} sales chart showing ${chartData.map(({ label }) => label).join(', ')}`}>
      <div className={styles.yLabels} aria-hidden="true">
        {axisLabels.map((label, index) => <span key={index}>{label}</span>)}
      </div>
      <svg className={styles.chartSvg} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {[top, top + 36, top + 72, top + 108, bottom].map((y) => (
          <line className={styles.gridLine} key={y} x1={left} x2={right} y1={y} y2={y} />
        ))}
        {points.map(({ x }, index) => (
          <line className={styles.gridLineVertical} key={index} x1={x} x2={x} y1={top} y2={bottom} />
        ))}
        <path className={styles.chartArea} d={areaPath} />
        <path className={styles.chartLine} d={linePath} />
        {points.map(({ label, x, y }) => (
          <circle className={styles.chartPoint} key={label} cx={x} cy={y} r="5" />
        ))}
      </svg>
      <div className={styles.xLabels} aria-hidden="true">
        {chartData.map(({ label }) => <span key={label}>{label}</span>)}
      </div>
    </div>
  )
}

function AdminSales() {
  const [period, setPeriod] = useState('monthly')
  const [dashboard, setDashboard] = useState(null)
  const [chartData, setChartData] = useState([])
  const [topItems, setTopItems] = useState([])
  const [recentSales, setRecentSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchSalesData = useCallback(async () => {
    const today = new Date()
    const from = new Date(today)
    if (period === 'weekly') from.setUTCDate(from.getUTCDate() - 6)
    else from.setUTCDate(1)
    const range = `?from=${dateString(from)}&to=${dateString(today)}`
    const [dashboardResponse, salesResponse, itemResponse, orderRecords] = await Promise.all([
      apiRequest('/admin/dashboard'),
      apiRequest(`/admin/reports/sales${range}`),
      apiRequest('/admin/reports/menu-items?limit=5'),
      apiRequestAll('/admin/orders'),
    ])
    return {
      dashboard: dashboardResponse.data,
      chartData: buildChartData(salesResponse.data, period),
      topItems: itemResponse.data,
      recentSales: orderRecords.slice(0, 5),
    }
  }, [period])

  useEffect(() => {
    let active = true
    fetchSalesData()
      .then((result) => {
        if (!active) return
        setDashboard(result.dashboard)
        setChartData(result.chartData)
        setTopItems(result.topItems)
        setRecentSales(result.recentSales)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load current sales data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchSalesData])

  const refreshSales = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchSalesData()
      setDashboard(result.dashboard)
      setChartData(result.chartData)
      setTopItems(result.topItems)
      setRecentSales(result.recentSales)
    } catch (requestError) {
      setError(requestError.message || 'Unable to load current sales data.')
    } finally {
      setLoading(false)
    }
  }

  const currency = dashboard?.currency || 'NGN'
  const salesMetrics = dashboard ? [
    { label: 'Confirmed Sales (30d)', value: formatCurrency(dashboard.confirmedSales30d?.total_minor, currency), icon: 'cart' },
    { label: 'Total Orders', value: Number(dashboard.orders?.total || 0).toLocaleString('en-NG'), icon: 'orders' },
    { label: 'Active Customers', value: Number(dashboard.activeUsers || 0).toLocaleString('en-NG'), icon: 'users' },
    { label: 'Delivered Orders (30d)', value: Number(dashboard.orders?.delivered_30d || 0).toLocaleString('en-NG'), icon: 'star' },
  ] : []

  return (
    <main className={styles.salesPage}>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading current production data…</p>}
      <button type="button" onClick={refreshSales} disabled={loading}>Refresh data</button>
      <section className={styles.metrics} aria-label="Sales summary">
        {salesMetrics.map(({ label, value, icon }) => (
          <article className={styles.metricCard} key={label}>
            <span className={styles.metricIcon}><SalesIcon name={icon} /></span>
            <strong>{value}</strong>
            <span>{label}</span>
            <SalesIcon name={icon} />
          </article>
        ))}
      </section>

      <section className={styles.panel} aria-labelledby="sales-chart-title">
        <div className={styles.panelHeading}>
          <h2 id="sales-chart-title"><SalesIcon name="cart" /> Sales Chart</h2>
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
        <SalesChart period={period} data={chartData} />
      </section>

      <div className={styles.bottomGrid}>
        <section className={`${styles.panel} ${styles.topItems}`} aria-labelledby="top-items-title">
          <div className={styles.panelHeading}>
            <h2 id="top-items-title"><SalesIcon name="trophy" /> Top Selling Items</h2>
            <Link to="/admin/menu">View All <SalesIcon name="arrow" /></Link>
          </div>
          <ol className={styles.topList}>
            {topItems.map((item) => (
              <li key={`${item.menu_item_id || 'archived'}-${item.name}`}>
                <MealImage src={item.image_url} alt="" />
                <div><strong>{item.name}</strong><span>{Number(item.order_count || 0).toLocaleString('en-NG')} items sold</span></div>
                <strong className={styles.revenue}>{formatCurrency(item.revenue_minor, currency)}</strong>
              </li>
            ))}
            {!loading && topItems.length === 0 && <li>No confirmed item sales yet.</li>}
          </ol>
        </section>

        <section className={`${styles.panel} ${styles.recentSales}`} aria-labelledby="recent-sales-title">
          <div className={styles.panelHeading}>
            <h2 id="recent-sales-title"><SalesIcon name="orders" /> Recent Sales</h2>
            <Link to="/admin/orders">View All <SalesIcon name="arrow" /></Link>
          </div>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr><th>Date &amp; Time</th><th>Order ID</th><th>Customer</th><th>Amount</th><th>Status</th></tr>
              </thead>
              <tbody>
                {recentSales.map((order) => {
                  const status = orderStatusLabel(order.status)
                  return <tr key={order.id}>
                    <td>{new Date(order.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td>#{order.order_number}</td>
                    <td>{order.customer_name}</td>
                    <td className={styles.saleAmount}>{formatCurrency(order.total_minor, currency)}</td>
                    <td><span className={`${styles.statusBadge} ${styles[`status${status.replaceAll(' ', '')}`]}`}>{status}</span></td>
                  </tr>
                })}
                {!loading && recentSales.length === 0 && <tr><td colSpan="5">No orders found.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminSales
