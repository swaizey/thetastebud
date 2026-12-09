import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useOrder } from '../../context/useOrder'
import { readCart, saveCart } from '../../utils/orderStorage'
import { apiRequest } from '../../utils/api.js'
import styles from './OrderDetails.module.css'
import { formatDateTime } from '../../utils/dateTime.js'

const money = (amount) => `₦${amount.toLocaleString('en-NG')}`
const steps = ['Order Placed', 'Preparing', 'On The Way', 'Delivered']
const statusLabels = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  on_the_way: 'On the Way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  approved: 'Approved',
}
const statusStep = {
  pending: 0,
  confirmed: 0,
  approved: 1,
  preparing: 1,
  ready_for_pickup: 1,
  on_the_way: 2,
  delivered: 3,
  cancelled: -1,
}

function statusBucket(status) {
  if (status === 'pending' || status === 'delivered' || status === 'cancelled') return status
  return 'approved'
}

function statusValue(order) {
  if (order.statusValue) return order.statusValue
  return order.status === 'on the way' ? 'on_the_way' : order.status
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : formatDateTime(date)
}

function mapRemoteOrder(savedOrder, source) {
  const status = savedOrder.status
  return {
    id: savedOrder.id,
    source,
    status: statusBucket(status),
    statusValue: status,
    createdAt: savedOrder.created_at,
    expectedDeliveryAt: savedOrder.expected_delivery_at,
    deliveryNote: savedOrder.delivery_note,
    deliveryAddress: savedOrder.deliveryAddress
      ? {
        label: savedOrder.deliveryAddress.label || 'Home',
        recipient: savedOrder.deliveryAddress.recipientName || '',
        phone: savedOrder.deliveryAddress.recipientPhone || '',
        address: savedOrder.deliveryAddress.addressLine || '',
        city: savedOrder.deliveryAddress.city || '',
        state: savedOrder.deliveryAddress.region || '',
        country: savedOrder.deliveryAddress.country || '',
        deliveryInstructions: savedOrder.deliveryAddress.deliveryInstructions || '',
      }
      : null,
    subtotal: Number(savedOrder.subtotal_minor) / 100,
    deliveryFee: Number(savedOrder.delivery_fee_minor) / 100,
    total: Number(savedOrder.total_minor) / 100,
    items: savedOrder.items.map((item) => ({
      id: item.menu_item_id || item.id,
      name: item.item_name,
      image: item.image_url,
      price: Number(item.unit_price_minor) / 100,
      quantity: Number(item.quantity),
    })),
  }
}

function OrderIcon({ name }) {
  const paths = {
    back: <path d="m15 18-6-6 6-6" />,
    support: <><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 12H3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v-7H4Zm16 0h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2v-7h1ZM18 19a6 6 0 0 1-6 3h-1" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    summary: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    reorder: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function OrderDetails() {
  const { orderId } = useParams()
  const location = useLocation()
  const { state } = location
  const navigate = useNavigate()
  const { orders, setOrders } = useOrder()
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const cachedOrder = orders.find((savedOrder) => savedOrder.id === orderId)
  const stateOrder = state?.order?.id === orderId && Array.isArray(state.order.items) ? state.order : null
  const source = new URLSearchParams(location.search).get('source')
  const isCheckoutOrder = source === 'checkout' ||
    cachedOrder?.source === 'checkout' ||
    stateOrder?.source === 'checkout' ||
    orderId.startsWith('TBJ-')
  const [fetchedOrderResult, setFetchedOrderResult] = useState({ orderId: null, order: null, error: '' })

  useEffect(() => {
    if (authLoading || !userId) return undefined

    let active = true
    const refreshOrder = async () => {
      try {
        const endpoint = isCheckoutOrder ? 'checkout-orders' : 'orders'
        const response = await apiRequest(`/${endpoint}/${encodeURIComponent(orderId)}`)
        const savedOrder = response.data
        if (!Array.isArray(savedOrder.items)) throw new TypeError('The order response must contain its items.')
        if (!active) return

        const order = mapRemoteOrder(savedOrder, isCheckoutOrder ? 'checkout' : 'managed')
        setFetchedOrderResult({ orderId, order, error: '' })
        setOrders((currentOrders) => {
          const existingIndex = currentOrders.findIndex((saved) => saved.id === orderId)
          if (existingIndex < 0) return [order, ...currentOrders]
          return currentOrders.map((saved, index) => index === existingIndex
            ? { ...saved, ...order }
            : saved)
        })
      } catch (error) {
        if (!active) return
        setFetchedOrderResult((current) => ({
          orderId,
          order: current.orderId === orderId ? current.order : null,
          error: error.message || 'Unable to refresh this order.',
        }))
      }
    }

    refreshOrder()
    const intervalId = window.setInterval(refreshOrder, 30_000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshOrder()
    }
    const handleServiceWorkerMessage = (event) => {
      if (event.data?.type === 'order-updated') refreshOrder()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage)
    }

    return () => {
      active = false
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage)
      }
    }
  }, [authLoading, isCheckoutOrder, orderId, setOrders, userId])

  const currentOrderResult = fetchedOrderResult.orderId === orderId ? fetchedOrderResult : null
  const order = currentOrderResult?.order || cachedOrder || stateOrder
  const loading = !order && (authLoading || (user && !currentOrderResult))
  const fetchError = currentOrderResult?.error || ''

  if (!order) {
    return (
      <main className={styles.page}>
        <section className={styles.notFound}>
          <h1>{loading ? 'Loading order…' : 'Order not found'}</h1>
          <p>{loading ? 'Retrieving your order details.' : fetchError || 'We couldn’t find this order. It may have been removed from your order history.'}</p>
          <Link to="/order">Back to Orders</Link>
        </section>
      </main>
    )
  }

  const firstItem = order.items[0]
  const currentStatus = statusValue(order)
  const currentStatusLabel = statusLabels[currentStatus] || currentStatus
  const currentStep = statusStep[currentStatus] ?? 0
  const itemCount = order.items.reduce((count, item) => count + item.quantity, 0)
  const dateLabel = formatDate(order.createdAt)

  const reorder = () => {
    const itemsById = new Map(readCart().map((item) => [item.id, item]))
    order.items.forEach((item) => {
      const currentItem = itemsById.get(item.id)
      itemsById.set(item.id, {
        ...item,
        quantity: item.quantity + (currentItem?.quantity ?? 0),
      })
    })
    saveCart(Array.from(itemsById.values()))
    navigate('/order')
  }

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <Link className={styles.headerButton} to="/order" aria-label="Back to orders">
            <OrderIcon name="back" />
          </Link>
          <h1>Order Details</h1>
          <Link className={styles.headerButton} to="/contact" aria-label="Contact support">
            <OrderIcon name="support" />
          </Link>
        </header>

        <section className={styles.orderHero} aria-labelledby="order-name">
          <MealImage src={firstItem.image} alt={firstItem.name} />
          <div className={styles.orderIntro}>
            <h2 id="order-name">
              {firstItem.name}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ''}
            </h2>
            <p>Order #{order.id}</p>
            <p className={styles.orderDate}>
              <OrderIcon name="calendar" />
              <time dateTime={order.createdAt}>{dateLabel}</time>
            </p>
            <span className={`${styles.status} ${styles[`status${currentStatusLabel.replaceAll(' ', '')}`] || ''}`}>
              <OrderIcon name="check" />
              {currentStatusLabel}
            </span>
            {order.expectedDeliveryAt && (
              <p className={styles.deliveryInfo}>
                <OrderIcon name="calendar" />
                Estimated delivery: <time dateTime={order.expectedDeliveryAt}>{formatDate(order.expectedDeliveryAt)}</time>
              </p>
            )}
            {order.deliveryNote && <p className={styles.deliveryNote}>Delivery note: {order.deliveryNote}</p>}
            {order.deliveryAddress && (
              <p className={styles.deliveryNote}>
                Delivering to {order.deliveryAddress.recipient}: {order.deliveryAddress.address},
                {' '}{order.deliveryAddress.city}, {order.deliveryAddress.state}, {order.deliveryAddress.country}
                {order.deliveryAddress.deliveryInstructions
                  ? ` · ${order.deliveryAddress.deliveryInstructions}`
                  : ''}
              </p>
            )}
          </div>
        </section>

        {fetchError && <p className={styles.refreshWarning} role="status">Order updates could not be refreshed: {fetchError}</p>}

        <section className={styles.progress} aria-label={`Order progress: ${currentStatusLabel}`}>
          <ol>
            {steps.map((step, index) => (
              <li className={currentStep >= 0 && index <= currentStep ? styles.stepDone : ''} key={step}>
                <span className={styles.stepMarker}>
                  <OrderIcon name="check" />
                </span>
                <span className={styles.stepLabel}>{step}</span>
                {currentStep >= 0 && index === currentStep && (
                  <span className={styles.stepCurrent}>Current status</span>
                )}
              </li>
            ))}
          </ol>
          {currentStatus === 'cancelled' && (
            <p className={styles.cancelledMessage}>This order has been cancelled.</p>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="items-title">
          <div className={styles.panelHeading}>
            <h2 id="items-title"><OrderIcon name="bag" /> Items in Your Order</h2>
            <span>{itemCount} {itemCount === 1 ? 'Item' : 'Items'}</span>
          </div>
          <ul className={styles.items}>
            {order.items.map((item) => (
              <li className={styles.item} key={item.id}>
                <MealImage src={item.image} alt="" />
                <div className={styles.itemInfo}>
                  <h3>{item.name}</h3>
                  <p>{money(item.price)} each</p>
                  <strong>{money(item.price * item.quantity)}</strong>
                </div>
                <span className={styles.quantity}>Qty: {item.quantity}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${styles.panel} ${styles.summary}`} aria-labelledby="summary-title">
          <h2 id="summary-title"><OrderIcon name="summary" /> Order Summary</h2>
          <dl>
            <div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
            <div><dt>Delivery Fee</dt><dd>{money(order.deliveryFee)}</dd></div>
          </dl>
          <div className={styles.total}><span>Total Amount</span><strong>{money(order.total)}</strong></div>
        </section>

        <div className={styles.actions}>
          <button className={styles.reorderButton} type="button" onClick={reorder}>
            <OrderIcon name="reorder" /> Reorder
          </button>
          <Link className={styles.homeButton} to="/">
            <OrderIcon name="home" /> Back to Home
          </Link>
        </div>

        <p className={styles.thankYou}>Thank you for choosing The Taste Bud!</p>
      </div>
    </main>
  )
}

export default OrderDetails
