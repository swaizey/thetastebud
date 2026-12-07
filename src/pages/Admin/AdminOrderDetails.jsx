import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import styles from './AdminOrderDetails.module.css'
import { apiRequest } from '../../utils/api'

const statuses = [
  ['pending', 'Pending'],
  ['confirmed', 'Confirmed'],
  ['preparing', 'Preparing'],
  ['ready_for_pickup', 'Ready for Pickup'],
  ['on_the_way', 'On the Way'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
]

function DetailsIcon({ name }) {
  const paths = {
    back: <path d="M19 12H5m7 7-7-7 7-7" />,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    phone: <path d="M7 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-2l-5-2-2 3a14 14 0 0 1-7-7l3-2-3-5Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    utensils: <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3v18M17 3c-3 3-3 8 0 10h3V3" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    checkCircle: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    delivery: <><path d="M3 6h12v11H3zM15 10h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    calendarClock: <><rect x="3" y="5" width="13" height="16" rx="2" /><path d="M8 3v4M3 10h13M19 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 1.5V15l1 1" /></>,
    print: <><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6zM18 12h.01" /></>,
    cancel: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>,
    reschedule: <><path d="M20 7v5h-5" /><path d="M19 12a7 7 0 1 1-2-5" /></>,
  }

  return <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

function OrderCustomerAvatar({ order }) {
  if (order.avatar) return <img className={styles.customerAvatar} src={order.avatar} alt="" />

  const initials = (order.customer || 'C').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return <span className={styles.avatarFallback} aria-label={`${order.customer} avatar`}>{initials}</span>
}

function formatAmount(minor, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100)
}

function formatOrderDate(date) {
  const parsedDate = new Date(date)
  return `${parsedDate.toLocaleDateString('en-NG', { dateStyle: 'medium' })} • ${parsedDate.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}`
}

function toLocalDateTimeValue(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

function AdminOrderDetails() {
  const { orderId } = useParams()
  const location = useLocation()
  const isCheckoutOrder = new URLSearchParams(location.search).get('source') === 'checkout'
  const etaInputRef = useRef(null)
  const [order, setOrder] = useState(null)
  const [draftStatus, setDraftStatus] = useState('')
  const [draftDeliveryAt, setDraftDeliveryAt] = useState('')
  const [draftDeliveryNote, setDraftDeliveryNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const fetchOrder = useCallback(async () => {
    const endpoint = isCheckoutOrder
      ? `/admin/checkout-orders/${orderId}`
      : `/orders/${orderId}`
    const response = await apiRequest(endpoint)
    return response.data
  }, [isCheckoutOrder, orderId])

  const applyOrder = useCallback((record) => {
    setOrder(record)
    setDraftStatus(record.status)
    setDraftDeliveryAt(toLocalDateTimeValue(record.expected_delivery_at))
    setDraftDeliveryNote(record.delivery_note || '')
  }, [])

  useEffect(() => {
    let active = true
    fetchOrder()
      .then((record) => {
        if (!active) return
        applyOrder(record)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load this order.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [applyOrder, fetchOrder])

  const refreshOrder = async () => {
    setLoading(true)
    setError('')
    try {
      applyOrder(await fetchOrder())
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this order.')
    } finally {
      setLoading(false)
    }
  }

  const updateOrder = async (event) => {
    event.preventDefault()
    if (!order) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const endpoint = isCheckoutOrder
        ? `/admin/checkout-orders/${order.id}/status`
        : `/admin/orders/${order.id}/status`
      await apiRequest(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({
          status: draftStatus,
          expectedDeliveryAt: draftDeliveryAt ? new Date(draftDeliveryAt).toISOString() : null,
          deliveryNote: draftDeliveryNote.trim() || null,
        }),
      })
      setNotice('Order updated successfully.')
      await refreshOrder()
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this order.')
    } finally {
      setBusy(false)
    }
  }

  const cancelOrder = async () => {
    if (!order) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const endpoint = isCheckoutOrder
        ? `/admin/checkout-orders/${order.id}/status`
        : `/admin/orders/${order.id}/status`
      await apiRequest(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      })
      setNotice('Order cancelled successfully.')
      await refreshOrder()
    } catch (requestError) {
      setError(requestError.message || 'Unable to cancel this order.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <main className={styles.missingOrder}><p role="status">Loading current production order…</p></main>
  }
  if (error && !order) {
    return (
      <main className={styles.missingOrder}>
        <p role="alert">{error}</p>
        <Link to="/admin/orders">Back to Orders</Link>
      </main>
    )
  }
  if (!order) return null

  const status = order.status
  const displayedStatus = draftStatus || status
  const statusName = statuses.find(([value]) => value === displayedStatus)?.[1] || displayedStatus
  const canSelectStatus = (nextStatus) => {
    if (nextStatus === status) return true
    if (nextStatus === 'cancelled') {
      return isCheckoutOrder || order.payment_status !== 'payment_confirmed'
    }
    return isCheckoutOrder || nextStatus === 'pending' || order.payment_status === 'payment_confirmed'
  }
  const progressStatuses = statuses.filter(([value]) => value !== 'cancelled').map(([, label]) => label)
  const currentStep = progressStatuses.indexOf(statusName)
  const statusIcons = {
    pending: 'clock',
    confirmed: 'checkCircle',
    preparing: 'utensils',
    ready_for_pickup: 'bag',
    on_the_way: 'delivery',
    delivered: 'check',
    cancelled: 'cancel',
  }
  const items = order.items || []
  const currency = order.currency || 'NGN'
  const address = [order.address_line, order.city, order.region, order.country].filter(Boolean).join(', ') ||
    (isCheckoutOrder ? 'Not collected; confirm with the customer.' : 'No delivery address provided.')
  const expectedDelivery = draftDeliveryAt
    ? new Date(draftDeliveryAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Not scheduled'

  return (
    <main className={styles.detailsPage}>
      {error && <p role="alert">{error}</p>}
      <div className={styles.topGrid}>
        <section className={styles.orderInfoCard} aria-label="Order and customer information">
          <div className={styles.orderSummary}>
            <span className={styles.bagIcon}><DetailsIcon name="bag" /></span>
            <span className={styles.label}>Order ID</span>
            <strong className={styles.orderId}>#{order.order_number}</strong>
            <span className={`${styles.statusBadge} ${styles[`status${statusName.replaceAll(' ', '')}`]}`}>
              <span />{statusName}
            </span>
            <div className={styles.orderPlaced}>
              <DetailsIcon name="calendar" />
              <span><small>Order Date</small><strong>{formatOrderDate(order.created_at)}</strong></span>
            </div>
          </div>
          <div className={styles.customerDetails}>
            <div className={styles.customerIdentity}>
              <OrderCustomerAvatar order={order} />
              <span><small>Customer</small><strong>{order.customer_name}</strong></span>
            </div>
            <p><DetailsIcon name="phone" />{order.customer_phone}</p>
            <p><DetailsIcon name="mail" />{order.customer_email}</p>
            <div className={styles.deliveryAddress}>
              <DetailsIcon name="pin" />
              <span>
                <small>{order.address_label || 'Delivery Address'}</small>
                {order.delivery_recipient_name && <strong>{order.delivery_recipient_name}</strong>}
                <span>{address}</span>
                {order.delivery_recipient_phone && <span>Delivery phone: {order.delivery_recipient_phone}</span>}
                {order.delivery_instructions && <span>Instructions: {order.delivery_instructions}</span>}
              </span>
            </div>
          </div>
        </section>

        <section className={styles.deliveryEstimate} aria-labelledby="delivery-estimate-title">
          <h2 id="delivery-estimate-title"><DetailsIcon name="clock" />Estimated Delivery</h2>
          <strong>{expectedDelivery}</strong>
          <span>{isCheckoutOrder
            ? `WhatsApp: ${order.whatsapp_status || 'unknown'}; payment is not tracked here`
            : `Payment: ${order.payment_status?.replaceAll('_', ' ') || 'Unknown'}`}</span>
          <button type="button" onClick={() => etaInputRef.current?.focus()}>
            <DetailsIcon name="calendar" />Update Date
          </button>
        </section>
      </div>

      <div className={styles.contentGrid}>
        <section className={`${styles.panel} ${styles.orderedItemsPanel}`} aria-labelledby="ordered-items-title">
          <h2 className={styles.panelTitle} id="ordered-items-title"><DetailsIcon name="utensils" />Ordered Items</h2>
          <div className={styles.itemsList}>
            {items.map((item) => (
              <article className={styles.orderItem} key={item.id}>
                <MealImage className={styles.itemImageFallback} src={item.image_url} alt="" />
                <span className={styles.itemName}><strong>{item.item_name}</strong><small>{item.quantity} ordered</small></span>
                <strong className={styles.unitAmount}>{formatAmount(item.unit_price_minor, currency)}</strong>
                <span className={styles.quantity}>× {item.quantity}</span>
                <strong className={styles.itemTotal}>{formatAmount(item.line_total_minor, currency)}</strong>
              </article>
            ))}
            {items.length === 0 && <p className={styles.noItems}>No items were recorded for this order.</p>}
          </div>
          <dl className={styles.amountSummary}>
            <div><dt>Subtotal</dt><dd>{formatAmount(order.subtotal_minor, currency)}</dd></div>
            <div><dt>Delivery Fee</dt><dd>{formatAmount(order.delivery_fee_minor, currency)}</dd></div>
            <div className={styles.totalAmount}><dt>Total Amount</dt><dd>{formatAmount(order.total_minor, currency)}</dd></div>
          </dl>
        </section>

        <section className={`${styles.panel} ${styles.statusPanel}`} aria-labelledby="update-status-title">
          <h2 className={styles.panelTitle} id="update-status-title"><DetailsIcon name="refresh" />Update Order Status</h2>
          <ol className={styles.statusTimeline}>
            {statuses.map(([value, name], index) => {
              const isCancelled = displayedStatus === 'cancelled' && value === 'cancelled'
              const isComplete = displayedStatus !== 'cancelled' && value !== 'cancelled' && index < currentStep
              const isCurrent = value === displayedStatus
              const isSelectable = canSelectStatus(value)
              return (
                <li className={`${isComplete ? styles.stepComplete : ''} ${isCurrent || isCancelled ? styles.stepCurrent : ''} ${isCancelled ? styles.stepCancelled : ''}`} key={name}>
                  <button
                    className={styles.statusChoice}
                    type="button"
                    aria-label={`Set order status to ${name}`}
                    aria-pressed={isCurrent}
                    title={isSelectable
                      ? `Select ${name}`
                      : value === 'cancelled'
                        ? 'Use the refund workflow before cancelling a payment-confirmed order'
                        : 'Confirm payment before fulfillment'}
                    disabled={busy || !isSelectable}
                    onClick={() => {
                      setDraftStatus(value)
                      setError('')
                      setNotice('')
                    }}
                  >
                    <span className={styles.stepIcon}>
                      <DetailsIcon name={statusIcons[value]} />
                    </span>
                    <span>{name}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className={styles.statusHelp}>Choose a status, then click Update Order to save it.</p>
          <form className={styles.statusForm} onSubmit={updateOrder}>
            <label>
              Expected Delivery Date &amp; Time
              <span className={styles.etaInputWrap}>
                <input ref={etaInputRef} type="datetime-local" value={draftDeliveryAt} onChange={(event) => setDraftDeliveryAt(event.target.value)} />
                <DetailsIcon name="clock" />
              </span>
            </label>
            <label>
              Delivery note
              <textarea value={draftDeliveryNote} maxLength="1000" onChange={(event) => setDraftDeliveryNote(event.target.value)} />
            </label>
            {!isCheckoutOrder && order.payment_status !== 'payment_confirmed' && (
              <p role="note">Confirm payment to enable fulfillment statuses.</p>
            )}
            {isCheckoutOrder && <p role="note">Confirm any payment separately before fulfillment; checkout payments are not tracked here.</p>}
            <button className={styles.updateButton} type="submit" disabled={busy}><DetailsIcon name="check" />{busy ? 'Saving…' : 'Update Order'}</button>
            {notice && <p className={styles.notice} role="status">{notice}</p>}
          </form>
        </section>
      </div>

      <div className={styles.bottomGrid}>
        <section className={`${styles.panel} ${styles.notesPanel}`} aria-labelledby="order-notes-title">
          <h2 className={styles.panelTitle} id="order-notes-title"><DetailsIcon name="bag" />Order Notes / Special Instructions</h2>
          <p>{order.delivery_instructions || order.delivery_note || 'No special instructions were provided.'}</p>
        </section>
        <section className={`${styles.panel} ${styles.actionsPanel}`} aria-labelledby="order-actions-title">
          <h2 className={styles.panelTitle} id="order-actions-title"><DetailsIcon name="refresh" />Order Actions</h2>
          <div className={styles.actions}>
            <button type="button" onClick={() => window.print()}><DetailsIcon name="print" />Print Receipt</button>
            <button type="button" onClick={cancelOrder} disabled={busy || !canSelectStatus('cancelled')}><DetailsIcon name="cancel" />Cancel Order</button>
            <button type="button" onClick={() => etaInputRef.current?.focus()}><DetailsIcon name="reschedule" />Reschedule</button>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminOrderDetails
