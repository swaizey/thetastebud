import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import styles from './AdminOrders.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'

const pageSize = 6
const statusNames = ['Pending', 'Confirmed', 'Preparing', 'Ready for Pickup', 'On the Way', 'Delivered', 'Cancelled']
const statusValues = {
  Pending: 'pending',
  Confirmed: 'confirmed',
  Preparing: 'preparing',
  'Ready for Pickup': 'ready_for_pickup',
  'On the Way': 'on_the_way',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
}
const statusLabels = Object.fromEntries(Object.entries(statusValues).map(([label, value]) => [value, label]))
const statusKeys = {
  Pending: 'pending',
  Confirmed: 'check',
  Preparing: 'preparing',
  'Ready for Pickup': 'check',
  'On the Way': 'onTheWay',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
}
const allowedTransitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['on_the_way', 'cancelled'],
  on_the_way: ['delivered'],
  delivered: [],
  cancelled: [],
}

function OrderIcon({ name }) {
  const paths = {
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    pending: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    chef: <><path d="M6 12a4 4 0 1 1 3-6.8A4 4 0 1 1 15 6a4 4 0 1 1 3 6H6ZM6 12v8h12v-8M9 15h6" /></>,
    preparing: <><path d="M6 12a4 4 0 1 1 3-6.8A4 4 0 1 1 15 6a4 4 0 1 1 3 6H6ZM6 12v8h12v-8M9 15h6" /></>,
    delivery: <><path d="M3 6h12v11H3zM15 10h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    onTheWay: <><path d="M3 6h12v11H3zM15 10h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    delivered: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    close: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>,
    cancelled: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    filter: <path d="M3 5h18l-7 8v5l-4 2v-7z" />,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    more: <><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></>,
    previous: <path d="m15 18-6-6 6-6" />,
    next: <path d="m9 18 6-6-6-6" />,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function OrderAvatar({ order }) {
  if (order.avatar) return <img className={styles.avatar} src={order.avatar} alt="" />

  const initials = (order.customer || 'C').split(' ').map((part) => part[0]).slice(0, 2).join('')
  return <span className={styles.avatarFallback} aria-label={`${order.customer} avatar`}>{initials}</span>
}

function formatAmount(amount) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0))
}

function formatOrderDate(date) {
  const parsedDate = new Date(date)
  return {
    date: parsedDate.toLocaleDateString('en-NG', { dateStyle: 'medium' }),
    time: parsedDate.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
  }
}

function OrderDate({ date }) {
  const formattedDate = formatOrderDate(date)

  return (
    <time className={styles.orderDate} dateTime={date}>
      <span>{formattedDate.date}</span>
      <small>{formattedDate.time}</small>
    </time>
  )
}

function AdminOrders() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyOrderId, setBusyOrderId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Status')
  const [dateFilter, setDateFilter] = useState('All Time')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [openActionsId, setOpenActionsId] = useState(null)

  const fetchOrders = useCallback(async () => {
    const records = await apiRequestAll('/admin/orders')
    return records.map((record) => ({
        ...record,
        number: record.order_number,
        source: record.source || 'managed',
        whatsappStatus: record.whatsapp_status,
        customer: record.customer_name || 'Customer',
        phone: record.customer_phone || '—',
        items: record.item_names ? record.item_names.split(', ') : [],
        itemCount: Number(record.item_count || 0),
        amount: Number(record.total_minor || 0) / 100,
        createdAt: record.created_at,
        status: statusLabels[record.status] || record.status,
        statusValue: record.status,
        eta: record.expected_delivery_at
          ? new Date(record.expected_delivery_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
          : '—',
      }))
  }, [])

  useEffect(() => {
    let active = true
    fetchOrders()
      .then((records) => {
        if (!active) return
        setOrders(records)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load current orders.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchOrders])

  const refreshOrders = async () => {
    setLoading(true)
    setError('')
    try {
      setOrders(await fetchOrders())
    } catch (requestError) {
      setError(requestError.message || 'Unable to load current orders.')
    } finally {
      setLoading(false)
    }
  }

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    const now = new Date()
    return orders.filter((order) => {
      const matchesSearch = !query ||
        [order.number, order.customer, order.phone, ...order.items]
          .some((value) => value.toLowerCase().includes(query))
      const matchesStatus = statusFilter === 'All Status' || order.status === statusFilter
      const orderDate = new Date(order.createdAt)
      const matchesDate = dateFilter === 'All Time' ||
        (dateFilter === 'Today' && orderDate.toDateString() === now.toDateString()) ||
        (dateFilter === 'Last 7 Days' && now - orderDate >= 0 && now - orderDate <= 7 * 24 * 60 * 60 * 1000)
      return matchesSearch && matchesStatus && matchesDate
    })
  }, [orders, search, statusFilter, dateFilter])

  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const allVisibleSelected = visibleOrders.length > 0 &&
    visibleOrders.every((order) => selectedIds.has(order.id))
  const pageWindowStart = Math.floor((currentPage - 1) / 5) * 5 + 1
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount - pageWindowStart + 1) },
    (_, index) => pageWindowStart + index,
  )

  const updateStatus = async (orderId, nextStatus) => {
    const order = orders.find((savedOrder) => savedOrder.id === orderId)
    if (!order || order.statusValue === nextStatus) {
      setOpenActionsId(null)
      return
    }

    setBusyOrderId(orderId)
    setError('')
    setOpenActionsId(null)
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await refreshOrders()
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this order.')
    } finally {
      setBusyOrderId(null)
    }
  }

  const toggleOrder = (orderId) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  const toggleVisibleOrders = () => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) visibleOrders.forEach((order) => next.delete(order.id))
      else visibleOrders.forEach((order) => next.add(order.id))
      return next
    })
  }

  const handleFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const statsCards = [
    { label: 'Total Orders', value: orders.length, icon: 'bag', color: 'peach' },
    { label: 'Pending', value: orders.filter((order) => order.statusValue === 'pending').length, icon: 'clock', color: 'orange' },
    { label: 'Preparing', value: orders.filter((order) => order.statusValue === 'preparing').length, icon: 'chef', color: 'blue' },
    { label: 'On the Way', value: orders.filter((order) => ['ready_for_pickup', 'on_the_way'].includes(order.statusValue)).length, icon: 'delivery', color: 'green' },
    { label: 'Delivered', value: orders.filter((order) => order.statusValue === 'delivered').length, icon: 'check', color: 'green' },
    { label: 'Cancelled', value: orders.filter((order) => order.statusValue === 'cancelled').length, icon: 'close', color: 'pink' },
  ]

  return (
    <main className={styles.ordersPage}>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading current production orders…</p>}
      <section className={styles.orderMetrics} aria-label="Order summary">
        {statsCards.map(({ label, value, icon, color }) => (
          <article className={styles.metricCard} key={label}>
            <span className={`${styles.metricIcon} ${styles[color]}`}><OrderIcon name={icon} /></span>
            <strong>{Number(value).toLocaleString('en-NG')}</strong>
            <span>{label}</span>
            <OrderIcon name={icon} />
          </article>
        ))}
      </section>

      <section className={styles.orderManagement} aria-label="Manage orders">
        <div className={styles.toolbar}>
          <label className={styles.searchBox}>
            <OrderIcon name="search" />
            <span className={styles.srOnly}>Search orders</span>
            <input
              type="search"
              placeholder="Search by customer name, phone or order ID..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </label>
          <label className={styles.selectWrap}>
            <OrderIcon name="calendar" />
            <span className={styles.srOnly}>Filter orders by date</span>
            <select value={dateFilter} onChange={handleFilter(setDateFilter)}>
              <option>All Time</option>
              <option>Today</option>
              <option>Last 7 Days</option>
            </select>
            <OrderIcon name="chevron" />
          </label>
          <label className={styles.selectWrap}>
            <OrderIcon name="filter" />
            <span className={styles.srOnly}>Filter orders by status</span>
            <select value={statusFilter} onChange={handleFilter(setStatusFilter)}>
              <option>All Status</option>
              {statusNames.map((status) => <option key={status}>{status}</option>)}
            </select>
            <OrderIcon name="chevron" />
          </label>
          <button className={styles.refreshButton} type="button" onClick={refreshOrders} disabled={loading}>
            <OrderIcon name="refresh" /> Refresh
          </button>
        </div>

        <div className={styles.orderTableWrap}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Select all visible orders"
                    checked={allVisibleSelected}
                    onChange={toggleVisibleOrders}
                  />
                </th>
                <th scope="col">Order ID</th>
                <th scope="col">Customer</th>
                <th scope="col">Items</th>
                <th scope="col">Amount</th>
                <th scope="col">Order Date</th>
                <th scope="col">Status</th>
                <th scope="col">ETA</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <tr className={selectedIds.has(order.id) ? styles.selectedRow : ''} key={order.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select order ${order.id}`}
                      checked={selectedIds.has(order.id)}
                      onChange={() => toggleOrder(order.id)}
                    />
                  </td>
                  <td className={styles.orderId}>
                    {order.source === 'checkout'
                      ? <span>#{order.number}<small>Online checkout</small></span>
                      : <Link to={`/admin/orders/${order.id}`} state={{ order }}>#{order.number}</Link>}
                  </td>
                  <td>
                    <div className={styles.customerCell}>
                      <OrderAvatar order={order} />
                      <span><strong>{order.customer}</strong><small>{order.phone}</small></span>
                    </div>
                  </td>
                  <td>
                    <span className={styles.itemImages}>{order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}</span>
                  </td>
                  <td className={styles.amount}>{formatAmount(order.amount)}</td>
                  <td><OrderDate date={order.createdAt} /></td>
                  <td>
                    <span className={`${styles.statusBadge} ${styles[`status${order.status.replaceAll(' ', '')}`]}`}>
                      <OrderIcon name={statusKeys[order.status] || 'pending'} />
                      {order.status}
                    </span>
                  </td>
                  <td className={styles.eta}>{order.eta}</td>
                  <td>
                    <div className={styles.rowActions}>
                      {order.source === 'checkout'
                        ? <span className={styles.checkoutStatus}>WhatsApp {order.whatsappStatus || 'pending'}</span>
                        : <>
                            <button type="button" aria-label={`View order ${order.id}`} onClick={() => navigate(`/admin/orders/${order.id}`, { state: { order } })}>
                              <OrderIcon name="eye" />
                            </button>
                            <div className={styles.actionMenuWrap}>
                              <button
                                type="button"
                                aria-label={`More actions for order ${order.id}`}
                                aria-expanded={openActionsId === order.id}
                                onClick={() => setOpenActionsId(openActionsId === order.id ? null : order.id)}
                              >
                                <OrderIcon name="more" />
                              </button>
                              {openActionsId === order.id && (
                                <div className={styles.actionMenu}>
                                  <span>Update status</span>
                                  {(allowedTransitions[order.statusValue] || [])
                                    .filter((statusValue) => statusValue === 'cancelled'
                                      ? order.payment_status !== 'payment_confirmed'
                                      : order.payment_status === 'payment_confirmed')
                                    .map((statusValue) => {
                                      const status = statusLabels[statusValue]
                                      return (
                                        <button
                                          disabled={busyOrderId === order.id}
                                          key={statusValue}
                                          type="button"
                                          onClick={() => updateStatus(order.id, statusValue)}
                                        >
                                          {status}
                                        </button>
                                      )
                                    })}
                                </div>
                              )}
                            </div>
                          </>}
                    </div>
                  </td>
                </tr>
              ))}
              {visibleOrders.length === 0 && (
                <tr><td className={styles.emptyResult} colSpan="9">No orders match these filters.</td></tr>
              )}
            </tbody>
          </table>

          <footer className={styles.tableFooter}>
            <span>
              {filteredOrders.length === 0
                ? 'Showing 0 orders'
                : `Showing ${(currentPage - 1) * pageSize + 1} – ${Math.min(currentPage * pageSize, filteredOrders.length)} of ${filteredOrders.length} orders`}
            </span>
            <nav className={styles.pagination} aria-label="Order list pages">
              <button type="button" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
                <OrderIcon name="previous" />
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  className={pageNumber === currentPage ? styles.currentPage : ''}
                  type="button"
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                  key={pageNumber}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              ))}
              <button type="button" aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>
                <OrderIcon name="next" />
              </button>
            </nav>
          </footer>
        </div>
      </section>

    </main>
  )
}

export default AdminOrders
