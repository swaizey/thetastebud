import { useEffect, useState } from 'react'
import { nanoid } from 'nanoid'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import { useOrder } from '../../context/useOrder'
import { useAuth } from '../../context/AuthContext.jsx'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import { apiRequest, apiRequestAll } from '../../utils/api.js'
import styles from './Order.module.css'
import orderHero from '../../assets/orderhero.png'
import logo from '../../assets/logo.png'
import {
  deduplicateAddresses,
  readAddresses,
  sameDeliveryAddress,
  saveAddresses,
} from '../../utils/accountStorage.js'
import {
  createOrderId,
  readCart,
  saveCart,
} from '../../utils/orderStorage'
import { formatDateTime } from '../../utils/dateTime.js'
import NotificationBell from '../../components/NotificationBell.jsx'

const tabs = [
  { id: 'cart', label: 'Cart', icon: 'cart' },
  { id: 'pending', label: 'Pending Orders', icon: 'clock' },
  { id: 'approved', label: 'Approved Orders', icon: 'check' },
  { id: 'delivered', label: 'Delivered Orders', icon: 'delivery' },
  { id: 'cancelled', label: 'Cancelled Orders', icon: 'cancelled' },
  { id: 'payment', label: 'Payment Instructions', icon: 'card' },
]

const money = (amount) => `₦${amount.toLocaleString('en-NG')}`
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

const emptyDeliveryAddress = {
  label: 'Home',
  recipient: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  country: 'Nigeria',
  deliveryInstructions: '',
}

function statusBucket(status) {
  if (status === 'pending' || status === 'delivered' || status === 'cancelled') return status
  return 'approved'
}

function mapAccountOrder(record, existing) {
  const itemNames = String(record.item_names || '').split(', ').filter(Boolean)
  const items = existing?.items?.length
    ? existing.items
    : (itemNames.length ? itemNames : ['Order details']).map((name, index) => ({
      id: `${record.id}-${index}`,
      name,
      image: logo,
      price: 0,
      quantity: 1,
    }))

  return {
    ...existing,
    id: record.id,
    source: record.source,
    createdAt: record.created_at,
    subtotal: Number(record.subtotal_minor ?? record.total_minor ?? 0) / 100,
    deliveryFee: Number(record.delivery_fee_minor || 0) / 100,
    total: Number(record.total_minor || 0) / 100,
    status: statusBucket(record.status),
    statusValue: record.status,
    expectedDeliveryAt: record.expected_delivery_at,
    deliveryNote: record.delivery_note,
    deliveryAddress: record.address_line
      ? {
        id: existing?.deliveryAddress?.id,
        label: record.address_label || 'Home',
        recipient: record.delivery_recipient_name || record.customer_name || '',
        phone: record.delivery_recipient_phone || record.customer_phone || '',
        address: record.address_line,
        city: record.city || '',
        state: record.region || '',
        country: record.country || 'Nigeria',
        deliveryInstructions: record.delivery_instructions || '',
        isDefault: existing?.deliveryAddress?.isDefault || false,
      }
      : existing?.deliveryAddress,
    whatsappStatus: record.whatsapp_status || existing?.whatsappStatus,
    items,
  }
}

function splitFullName(fullName = '') {
  const [firstName = '', ...lastNameParts] = fullName.trim().split(/\s+/).filter(Boolean)
  return { firstName, lastName: lastNameParts.join(' ') }
}

function normalizePhone(phone = '') {
  return phone.replace(/[^\d+]/g, '')
}

function toLocalDeliveryAddress(address) {
  if (!address) return null
  return {
    label: address.label || 'Home',
    recipient: address.recipientName || '',
    phone: address.recipientPhone || '',
    address: address.addressLine || '',
    city: address.city || '',
    state: address.region || '',
    country: address.country || '',
    deliveryInstructions: address.deliveryInstructions || '',
  }
}

function isValidPhone(phone = '') {
  return /^\+?[1-9]\d{7,14}$/.test(normalizePhone(phone))
}

function TabIcon({ name }) {
  const paths = {
    cart: <><rect x="3" y="7" width="18" height="9" rx="2" /><path d="M6 16v3M18 16v3M8 4v3M12 4v3M16 4v3M7 11h10" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    delivery: <><path d="M3 6h12v11H3zM15 10h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    cancelled: <path d="m6 6 12 12M18 6 6 18" />,
    card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
    bank: <><path d="m3 9 9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18M2 18h20" /></>,
    checkmark: <path d="m5 12 4 4L19 6" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    minus: <path d="M5 12h14" />,
    plus: <path d="M12 5v14M5 12h14" />,
    back: <><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></>,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function EmptyState({ title, description, action, to = '/menu' }) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyMark} aria-hidden="true">
        <TabIcon name="cart" />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Link to={to}>{action} <span aria-hidden="true">→</span></Link>
    </div>
  )
}

function PendingEmptyState() {
  return (
    <div className={styles.pendingEmpty}>
      <svg className={styles.pendingIllustration} viewBox="0 0 240 175" aria-hidden="true">
        <path className={styles.illustrationLeaf} d="M37 106c-20-9-24-26-23-40 16 4 29 15 30 33m5 21c-20-2-32 8-39 21 18 5 35 0 42-16" />
        <path className={styles.illustrationLeaf} d="M203 106c20-9 24-26 23-40-16 4-29 15-30 33m-5 21c20-2 32 8 39 21-18 5-35 0-42-16" />
        <rect x="68" y="24" width="100" height="119" rx="8" />
        <path d="M96 24v-9h44v9M88 61l7 7 12-14M116 64h31M88 88l7 7 12-14M116 91h23M88 115l7 7 12-14" />
        <circle cx="158" cy="121" r="32" />
        <path d="M158 102v20l13 8" />
        <path d="m187 45 12-11m-5 26 16-3m-29-28 3-15" />
      </svg>
      <h2>No Pending Orders</h2>
      <p>
        You have no orders currently being processed.
        <br />
        Start ordering your favorite meals now!
      </p>
      <Link className={styles.browseButton} to="/menu">
        Browse Menu <span aria-hidden="true">→</span>
      </Link>
    </div>
  )
}

function DeliveredEmptyState() {
  return (
    <div className={styles.deliveredEmpty}>
      <span className={styles.deliveredEmptyIcon} aria-hidden="true">
        <TabIcon name="delivery" />
      </span>
      <h2>No Delivered Orders Yet</h2>
      <p>Your completed deliveries will appear here once an order has been delivered.</p>
      <Link to="/menu">Browse Menu <span aria-hidden="true">→</span></Link>
    </div>
  )
}

function OrderCard({ order }) {
  const firstItem = order.items[0] || { name: 'Order details', image: logo }
  const actualStatus = order.statusValue || order.status
  const statusLabel = statusLabels[actualStatus] || actualStatus
  const statusClass = {
    pending: styles.statusPending,
    approved: styles.statusApproved,
    delivered: styles.statusDelivered,
    confirmed: styles.statusConfirmed,
    preparing: styles.statusPreparing,
    ready_for_pickup: styles.statusReadyforPickup,
    on_the_way: styles.statusOnTheWay,
    cancelled: styles.statusCancelled,
  }[actualStatus]

  return (
    <article className={`${styles.orderCard} ${actualStatus === 'delivered' ? styles.deliveredOrderCard : ''}`}>
      <MealImage className={styles.orderImage} src={firstItem.image} alt={firstItem.name} />
      <div className={styles.orderDetails}>
        <h2>{firstItem.name}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ''}</h2>
        <p>Order #{order.id}</p>
        <p className={styles.orderDate}>
          <TabIcon name="calendar" />
          {formatDateTime(order.createdAt)}
        </p>
        <p className={styles.orderTotal}>Total: <strong>{money(order.total)}</strong></p>
      </div>
      <div className={styles.orderActions}>
        <span className={`${styles.statusBadge} ${statusClass}`}>
          <TabIcon name={order.status === 'pending' ? 'clock' : 'check'} />
          {statusLabel}
        </span>
        <Link to={`/order/${order.id}${order.source === 'checkout' || order.id.startsWith('TBJ-') ? '?source=checkout' : ''}`}>
          View Details <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  )
}

function Order() {
  const [cart, setCart] = useState(readCart)
  const { orders, setOrders } = useOrder()
  const { user, loading: authLoading, refreshUser } = useAuth()
  const userId = user?.id
  const location = useLocation()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('cart')
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [customerEmail, setCustomerEmail] = useState('')
  const [deliveryDraftState, setDeliveryDraftState] = useState(null)
  const [deliveryHistoryState, setDeliveryHistoryState] = useState(null)
  const [deliveryAddressOpen, setDeliveryAddressOpen] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [checkoutPending, setCheckoutPending] = useState(false)
  const [pendingCheckoutId, setPendingCheckoutId] = useState('')
  const [profileDraft, setProfileDraft] = useState(null)
  const [ordersSyncError, setOrdersSyncError] = useState('')

  const savedDeliveryAddresses = userId ? readAddresses(userId) : []
  const deliveryHistoryAddresses = deliveryHistoryState && deliveryHistoryState.userId === userId
    ? deliveryHistoryState.addresses
    : []
  const deliveryAddresses = deduplicateAddresses([
    ...savedDeliveryAddresses,
    ...deliveryHistoryAddresses,
  ])
  const preferredAddress = deliveryAddresses.find((address) => address.isDefault) || deliveryAddresses[0]
  const currentDeliveryDraft = deliveryDraftState?.userId === userId ? deliveryDraftState : null
  const selectedAddressId = currentDeliveryDraft?.selectedAddressId ?? preferredAddress?.id ?? ''
  const deliveryAddress = currentDeliveryDraft?.deliveryAddress || (
    preferredAddress
      ? { ...emptyDeliveryAddress, ...preferredAddress }
      : {
        ...emptyDeliveryAddress,
        recipient: user?.fullName || '',
        phone: user?.phone || '',
      }
  )

  useEffect(() => {
    if (authLoading || !userId) return undefined

    let active = true
    const syncOrders = async () => {
      try {
        const records = await apiRequestAll('/orders')
        if (!active) return
        setDeliveryHistoryState({
          userId,
          addresses: records.flatMap((record) => record.address_line
            ? [{
              id: `order-${record.id}`,
              label: record.address_label || 'Home',
              recipient: record.delivery_recipient_name || record.customer_name || '',
              phone: record.delivery_recipient_phone || record.customer_phone || '',
              address: record.address_line,
              city: record.city || '',
              state: record.region || '',
              country: record.country || 'Nigeria',
              deliveryInstructions: record.delivery_instructions || '',
              isDefault: false,
            }]
            : []),
        })
        setOrders((currentOrders) => {
          const currentById = new Map(currentOrders.map((order) => [order.id, order]))
          const remoteOrders = records.map((record) => mapAccountOrder(record, currentById.get(record.id)))
          const remoteIds = new Set(remoteOrders.map((order) => order.id))
          return [...remoteOrders, ...currentOrders.filter((order) => !remoteIds.has(order.id))]
        })
        setOrdersSyncError('')
      } catch (syncError) {
        if (active) setOrdersSyncError(syncError.message || 'Unable to refresh your orders.')
      }
    }

    syncOrders()
    const intervalId = window.setInterval(syncOrders, 30_000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') syncOrders()
    }
    const handleServiceWorkerMessage = (event) => {
      if (event.data?.type === 'order-updated') syncOrders()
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
  }, [authLoading, setOrders, userId])

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0)
  const deliveryFee = cart.length > 0 ? 1000 : 0
  const total = subtotal + deliveryFee
  const nameParts = splitFullName(user?.fullName)
  const requiresName = !nameParts.firstName || !nameParts.lastName
  const requiresPhone = !isValidPhone(user?.phone || '')
  const requiresProfileUpdate = Boolean(user && (requiresName || requiresPhone))
  const currentProfileDraft = profileDraft?.userId === user?.id
    ? profileDraft
    : {
      userId: user?.id,
      firstName: nameParts.firstName,
      lastName: nameParts.lastName,
      phone: user?.phone || '',
    }
  const selectedOrder =
    orders.find((order) => order.id === selectedOrderId) ||
    orders.find((order) => order.status === 'pending')

  const updateCart = (nextCart) => {
    setCart(nextCart)
    saveCart(nextCart)
  }

  const clearCart = () => updateCart([])

  const changeQuantity = (itemId, difference) => {
    const nextCart = cart
      .map((item) =>
        item.id === itemId ? { ...item, quantity: item.quantity + difference } : item,
      )
      .filter((item) => item.quantity > 0)
    updateCart(nextCart)
  }

  const removeItem = (itemId) => {
    updateCart(cart.filter((item) => item.id !== itemId))
  }

  const updateProfileDraft = (field, value) => {
    setProfileDraft({ ...currentProfileDraft, [field]: value })
    setCheckoutError('')
  }

  const updateDeliveryAddress = (field, value) => {
    setDeliveryDraftState({
      userId,
      selectedAddressId,
      deliveryAddress: { ...deliveryAddress, [field]: value },
    })
    setCheckoutError('')
    setCheckoutNotice('')
  }

  const selectDeliveryAddress = (addressId) => {
    const selected = deliveryAddresses.find((address) => address.id === addressId)
    setDeliveryDraftState({
      userId,
      selectedAddressId: addressId,
      deliveryAddress: selected
        ? { ...emptyDeliveryAddress, ...selected }
        : {
          ...emptyDeliveryAddress,
          recipient: user?.fullName || '',
          phone: user?.phone || '',
        },
    })
    setCheckoutError('')
    setCheckoutNotice('')
  }

  const persistDeliveryAddress = () => {
    if (!userId) {
      setCheckoutError('Sign in before saving a delivery address.')
      return null
    }

    const normalizedAddress = {
      label: deliveryAddress.label.trim() || 'Home',
      recipient: deliveryAddress.recipient.trim(),
      phone: normalizePhone(deliveryAddress.phone),
      address: deliveryAddress.address.trim(),
      city: deliveryAddress.city.trim(),
      state: deliveryAddress.state.trim(),
      country: deliveryAddress.country.trim(),
      deliveryInstructions: deliveryAddress.deliveryInstructions.trim(),
    }
    if (normalizedAddress.recipient.length < 2 || normalizedAddress.recipient.length > 120 ||
      !isValidPhone(normalizedAddress.phone) || normalizedAddress.address.length < 5 ||
      normalizedAddress.address.length > 300 || normalizedAddress.city.length < 2 ||
      normalizedAddress.city.length > 100 || normalizedAddress.state.length < 2 ||
      normalizedAddress.state.length > 100 || normalizedAddress.country.length < 2 ||
      normalizedAddress.country.length > 80 || normalizedAddress.deliveryInstructions.length > 500) {
      setCheckoutError('Complete each delivery address field with valid details before saving.')
      return null
    }

    const duplicate = savedDeliveryAddresses.find((address) => sameDeliveryAddress(address, normalizedAddress))
    const savedAddress = {
      ...normalizedAddress,
      id: duplicate?.id || nanoid(),
      isDefault: duplicate?.isDefault || savedDeliveryAddresses.length === 0,
    }
    const nextAddresses = deduplicateAddresses([
      savedAddress,
      ...savedDeliveryAddresses.filter((address) => !sameDeliveryAddress(address, savedAddress)),
    ])

    try {
      saveAddresses(userId, nextAddresses)
    } catch (error) {
      setCheckoutError(error.message || 'Unable to save your delivery address.')
      return null
    }

    setDeliveryDraftState({
      userId,
      selectedAddressId: savedAddress.id,
      deliveryAddress: savedAddress,
    })
    setCheckoutError('')
    setCheckoutNotice('Delivery address saved to your address book.')
    return savedAddress
  }

  const placeOrder = async (event) => {
    event.preventDefault()
    if (cart.length === 0) return
    if (!user) {
      navigate('/login', { state: { from: location.pathname, checkout: true } })
      return
    }

    const email = (customerEmail || user.email).trim()
    if (!email || email.length > 254) {
      setCheckoutError('Enter a valid email address to continue.')
      return
    }

    const firstName = requiresName
      ? currentProfileDraft.firstName.trim()
      : nameParts.firstName
    const lastName = requiresName
      ? currentProfileDraft.lastName.trim()
      : nameParts.lastName
    const phone = requiresPhone
      ? normalizePhone(currentProfileDraft.phone)
      : normalizePhone(user.phone)

    if (requiresName && (!firstName || !lastName || `${firstName} ${lastName}`.length > 120)) {
      setCheckoutError('Enter both your first and last name to continue.')
      return
    }
    if (!isValidPhone(phone)) {
      setCheckoutError('Enter a valid phone number in international format.')
      return
    }

    const savedDeliveryAddress = persistDeliveryAddress()
    if (!savedDeliveryAddress) return

    setCheckoutPending(true)
    setCheckoutError('')
    setCheckoutNotice('')

    try {
      let checkoutUser = user
      if (requiresProfileUpdate) {
        await apiRequest('/users/me', {
          method: 'PATCH',
          body: JSON.stringify({
            ...(requiresName ? { fullName: `${firstName} ${lastName}` } : {}),
            ...(requiresPhone ? { phone } : {}),
          }),
        })
        checkoutUser = await refreshUser()
        if (!checkoutUser) throw new Error('Your profile could not be refreshed. Sign in and try again.')
      }

      const orderId = pendingCheckoutId || createOrderId(email)
      if (!pendingCheckoutId) setPendingCheckoutId(orderId)
      const response = await apiRequest('/checkout-orders', {
        method: 'POST',
        body: JSON.stringify({
          orderId,
          items: cart.map((item) => ({
            menuItemId: item.id,
            quantity: item.quantity,
          })),
          deliveryAddress: {
            label: savedDeliveryAddress.label,
            recipientName: savedDeliveryAddress.recipient,
            recipientPhone: savedDeliveryAddress.phone,
            addressLine: savedDeliveryAddress.address,
            city: savedDeliveryAddress.city,
            region: savedDeliveryAddress.state,
            country: savedDeliveryAddress.country,
            deliveryInstructions: savedDeliveryAddress.deliveryInstructions || null,
          },
        }),
      })
      const savedOrder = response.data
      const cartItemsById = new Map(cart.map((item) => [item.id, item]))
      const savedItems = savedOrder.items.map((item) => {
        const cartItem = cartItemsById.get(item.menuItemId)
        if (!cartItem) throw new Error('The saved order contains an unexpected meal. Please contact support.')
        return {
          ...cartItem,
          name: item.name,
          price: item.unitPriceMinor / 100,
          quantity: item.quantity,
        }
      })
      const order = {
        id: savedOrder.id,
        source: 'checkout',
        createdAt: savedOrder.createdAt,
        items: savedItems,
        subtotal: savedOrder.subtotalMinor / 100,
        deliveryFee: savedOrder.deliveryFeeMinor / 100,
        total: savedOrder.totalMinor / 100,
        status: 'pending',
        customerName: checkoutUser.fullName,
        customerEmail: checkoutUser.email,
        customerPhone: checkoutUser.phone,
        deliveryAddress: toLocalDeliveryAddress(savedOrder.deliveryAddress) || savedDeliveryAddress,
        whatsappStatus: savedOrder.whatsappStatus,
      }

      saveCart([])
      setOrders([order, ...orders])
      setCart([])
      setSelectedOrderId(order.id)
      setActiveTab('payment')
      setPendingCheckoutId('')
      if (savedOrder.whatsappStatus === 'failed') {
        setCheckoutNotice(savedOrder.notificationMessage)
      }
    } catch (error) {
      setCheckoutError(error.message || 'Unable to place your order. Please try again.')
    } finally {
      setCheckoutPending(false)
    }
  }

  const retryWhatsAppNotification = async () => {
    if (!selectedOrder) return

    setCheckoutPending(true)
    setCheckoutNotice('')
    try {
      const response = await apiRequest('/checkout-orders', {
        method: 'POST',
        body: JSON.stringify({
          orderId: selectedOrder.id,
          items: selectedOrder.items.map((item) => ({
            menuItemId: item.id,
            quantity: item.quantity,
          })),
          ...(selectedOrder.deliveryAddress
            ? {
              deliveryAddress: {
                label: selectedOrder.deliveryAddress.label,
                recipientName: selectedOrder.deliveryAddress.recipient,
                recipientPhone: selectedOrder.deliveryAddress.phone,
                addressLine: selectedOrder.deliveryAddress.address,
                city: selectedOrder.deliveryAddress.city,
                region: selectedOrder.deliveryAddress.state,
                country: selectedOrder.deliveryAddress.country,
                deliveryInstructions: selectedOrder.deliveryAddress.deliveryInstructions || null,
              },
            }
            : {}),
        }),
      })
      const savedOrder = response.data
      setOrders((currentOrders) => currentOrders.map((order) => (
        order.id === savedOrder.id
          ? { ...order, whatsappStatus: savedOrder.whatsappStatus }
          : order
      )))
      setCheckoutNotice(savedOrder.whatsappStatus === 'sent'
        ? 'The admin WhatsApp account was notified.'
        : savedOrder.notificationMessage)
    } catch (error) {
      setCheckoutNotice(error.message || 'Unable to retry the WhatsApp notification.')
    } finally {
      setCheckoutPending(false)
    }
  }

  const heroCopy = {
    cart: { eyebrow: 'Your Cart', firstLine: 'Good Food', secondLine: 'One Click Away', description: 'Review your items and proceed to checkout.' },
    checkout: { eyebrow: 'Checkout', firstLine: 'Checkout', secondLine: '', description: 'Confirm your details and payment method.' },
    pending: { eyebrow: 'Order Updates', firstLine: 'Pending Orders', secondLine: '', description: 'Your orders that are being processed.' },
    approved: { eyebrow: 'Order Updates', firstLine: 'Approved Orders', secondLine: '', description: 'Orders that have been approved and are being processed.' },
    delivered: { eyebrow: 'Order Updates', firstLine: 'My Orders', secondLine: '', description: 'Track your orders and stay updated.' },
    cancelled: { eyebrow: 'Order Updates', firstLine: 'Cancelled Orders', secondLine: '', description: 'Review orders that have been cancelled.' },
    payment: { eyebrow: 'Checkout', firstLine: 'Payment', secondLine: 'Instructions', description: 'Complete your payment to confirm your order.' },
  }[activeTab]
  const visibleOrders = orders.filter((order) => order.status === activeTab)
  const paymentHref = selectedOrder
    ? `mailto:hello@thetastebud.ng?subject=${encodeURIComponent(`Payment confirmation for order ${selectedOrder.id}`)}`
    : 'mailto:hello@thetastebud.ng?subject=Payment%20instructions'

  return (
    <main className={`${styles.page} ${styles.mobileOrderPage} ${activeTab === 'cart' ? styles.mobileCartPage : ''} ${activeTab === 'checkout' ? styles.mobileCheckoutPage : ''}`}>
      <header className={styles.mobileOrderHeader}>
        {activeTab === 'checkout' ? (
          <div className={`${styles.mobileOrderTopbar} ${styles.mobileCheckoutTopbar}`}>
            <button className={styles.mobileBackButton} type="button" onClick={() => setActiveTab('cart')} aria-label="Back to cart">
              <TabIcon name="back" />
            </button>
            <h1 className={styles.checkoutHeaderTitle}>Checkout</h1>
            <div className={styles.orderHeaderActions}>
              <NotificationBell cart inline />
            </div>
          </div>
        ) : (
          <>
            <div className={styles.mobileOrderTopbar}>
              <Link className={styles.mobileBackButton} to="/menu" aria-label="Back to menu">
                <TabIcon name="back" />
              </Link>
              <Link className={styles.mobileOrderBrand} to="/home" aria-label="The Taste Bud by Joy home">
                <img src={logo} alt="The Taste Bud by Joy" />
              </Link>
              <div className={styles.orderHeaderActions}>
                <NotificationBell cart inline />
                {activeTab === 'cart' && cart.length > 0 && (
                  <button className={styles.clearCartButton} type="button" onClick={clearCart}>
                    <TabIcon name="trash" />Clear Cart
                  </button>
                )}
              </div>
            </div>
            <div className={styles.mobileOrderTitle}>
              <h1>{activeTab === 'cart' ? 'Your Cart' : heroCopy.firstLine}</h1>
              <p>{activeTab === 'cart' ? 'Delicious meals, ready for you 😋' : heroCopy.description}</p>
              {activeTab === 'cart' && (
                <button className={styles.mobileViewOrders} type="button" onClick={() => setActiveTab('pending')}>
                  View My Orders <span aria-hidden="true">→</span>
                </button>
              )}
            </div>
          </>
        )}
      </header>
      <section className={styles.hero} aria-labelledby="order-page-title">
        <img className={styles.heroImage} src={orderHero} alt="" fetchPriority="high" />
        <div className={styles.heroOverlay} />
        <div className={styles.heroContent}>
          <p>{heroCopy.eyebrow}</p>
          <h1 id="order-page-title">
            {heroCopy.firstLine}
            {heroCopy.secondLine && (
              <>
                <br />
                <span>{heroCopy.secondLine}</span>
              </>
            )}
          </h1>
          <p className={styles.heroDescription}>{heroCopy.description}</p>
        </div>
        <span className={styles.heroWave} aria-hidden="true" />
      </section>

      <div className={styles.orderContent}>
        {activeTab !== 'checkout' && (
          <nav className={styles.tabs} aria-label="Order sections">
            {tabs.map(({ id, label, icon }) => {
              const count = id === 'cart'
                ? cart.reduce((itemCount, item) => itemCount + item.quantity, 0)
                : orders.filter((order) => order.status === id).length
              return (
                <button
                  className={`${styles.tab} ${activeTab === id ? styles.activeTab : ''}`}
                  key={id}
                  type="button"
                  aria-pressed={activeTab === id}
                  onClick={() => setActiveTab(id)}
                >
                  <TabIcon name={icon} />
                  <span>{label}</span>
                  {count > 0 && <span className={styles.tabCount}>{count}</span>}
                </button>
              )
            })}
          </nav>
        )}

        {ordersSyncError && activeTab !== 'cart' && (
          <p className={styles.checkoutError} role="alert">
            Order updates could not be refreshed: {ordersSyncError}
          </p>
        )}

        {activeTab === 'cart' && (
          cart.length > 0 ? (
            <section className={styles.cartView} aria-label="Shopping cart">
              <div className={styles.cartItems}>
                {cart.map((item) => (
                  <article className={styles.cartItem} key={item.id}>
                    <MealImage src={item.image} alt={item.name} />
                    <div className={styles.cartItemInfo}>
                      <h2>{item.name}</h2>
                      <p className={styles.itemPrice}>{money(item.price)}</p>
                      <div className={styles.quantityControl} aria-label={`${item.name} quantity`}>
                        <button
                          type="button"
                          aria-label={`Decrease ${item.name} quantity`}
                          onClick={() => changeQuantity(item.id, -1)}
                        >
                          <TabIcon name="minus" />
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.name} quantity`}
                          onClick={() => changeQuantity(item.id, 1)}
                        >
                          <TabIcon name="plus" />
                        </button>
                      </div>
                    </div>
                    <strong className={styles.itemTotal}>{money(item.price * item.quantity)}</strong>
                    <button
                      className={styles.removeButton}
                      type="button"
                      aria-label={`Remove ${item.name} from cart`}
                      onClick={() => removeItem(item.id)}
                    >
                      <TabIcon name="trash" />
                    </button>
                  </article>
                ))}
              </div>

              <section className={styles.summary} aria-labelledby="summary-title">
                <h2 id="summary-title">Order Summary</h2>
                <div><span>Subtotal ({cart.reduce((count, item) => count + item.quantity, 0)} items)</span><strong>{money(subtotal)}</strong></div>
                <div><span>Delivery Fee</span><strong>{money(deliveryFee)}</strong></div>
                <div className={styles.summaryTotal}><span>Total</span><strong>{money(total)}</strong></div>
                <button
                  className={styles.checkoutButton}
                  type="button"
                  onClick={() => {
                    setCheckoutError('')
                    setCheckoutNotice('')
                    setActiveTab('checkout')
                  }}
                  disabled={cart.length === 0}
                >
                  Proceed to Checkout <span aria-hidden="true">→</span>
                </button>
              </section>

              <Link className={styles.continueShopping} to="/menu">
                <span aria-hidden="true">←</span> Continue Shopping
              </Link>
            </section>
          ) : (
            <EmptyState
              title="Your cart is waiting"
              description="Browse our menu and add something delicious to your order."
              action="Browse Menu"
            />
          )
        )}

        {activeTab === 'checkout' && (
          cart.length > 0 ? (
            <form className={styles.checkoutPage} onSubmit={placeOrder}>
              <section className={styles.checkoutSection} aria-labelledby="checkout-contact-title">
                <h2 id="checkout-contact-title"><TabIcon name="delivery" /> Contact & Delivery Details</h2>
                {user && !requiresProfileUpdate && (
                  <div className={styles.checkoutContactDetails}>
                    <div><span>Name</span><strong>{user.fullName}</strong></div>
                    <div><span>Phone</span><strong>{user.phone}</strong></div>
                  </div>
                )}
                <label className={styles.checkoutEmail}>
                  <span>Email for your order code</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder="you@example.com"
                    required={Boolean(user)}
                    disabled={!user}
                    value={customerEmail || user?.email || ''}
                    onChange={(event) => {
                      setCustomerEmail(event.target.value)
                      setCheckoutError('')
                    }}
                  />
                  <small>{user ? 'Your code uses the first 3 letters before @.' : 'Sign in to continue to checkout.'}</small>
                </label>
                {requiresProfileUpdate && (
                  <fieldset className={styles.profilePrompt}>
                    <legend>Complete your profile before checkout</legend>
                    <p>These details are saved to your account and included with your order.</p>
                    <div className={styles.profilePromptFields}>
                      {requiresName && (
                        <>
                          <label>
                            <span>First name <span className={styles.requiredBadge}>Required</span></span>
                            <input
                              autoComplete="given-name"
                              maxLength={60}
                              name="firstName"
                              required
                              value={currentProfileDraft.firstName}
                              onChange={(event) => updateProfileDraft('firstName', event.target.value)}
                            />
                          </label>
                          <label>
                            <span>Last name <span className={styles.requiredBadge}>Required</span></span>
                            <input
                              autoComplete="family-name"
                              maxLength={60}
                              name="lastName"
                              required
                              value={currentProfileDraft.lastName}
                              onChange={(event) => updateProfileDraft('lastName', event.target.value)}
                            />
                          </label>
                        </>
                      )}
                      {requiresPhone && (
                        <label>
                          <span>Phone number <span className={styles.requiredBadge}>Required</span></span>
                          <input
                            autoComplete="tel"
                            inputMode="tel"
                            maxLength={24}
                            name="phone"
                            required
                            type="tel"
                            value={currentProfileDraft.phone}
                            onChange={(event) => updateProfileDraft('phone', event.target.value)}
                          />
                        </label>
                      )}
                    </div>
                  </fieldset>
                )}
                <details
                  className={styles.checkoutAddressDetails}
                  open={deliveryAddresses.length === 0 || deliveryAddressOpen}
                  onToggle={(event) => setDeliveryAddressOpen(event.currentTarget.open)}
                >
                  <summary>
                    <span>Delivery address</span>
                    <small>{selectedAddressId ? 'Review or edit details' : 'Add delivery details'}</small>
                  </summary>
                  <div className={styles.checkoutAddressForm}>
                  {deliveryAddresses.length > 0 ? (
                    <label className={styles.checkoutAddressField}>
                      <span>Previous delivery addresses</span>
                      <select
                        autoComplete="off"
                        value={selectedAddressId}
                        onChange={(event) => selectDeliveryAddress(event.target.value)}
                      >
                        <option value="">Enter a new delivery address</option>
                        {deliveryAddresses.map((address) => (
                          <option key={address.id} value={address.id}>
                            {address.label}: {address.address}, {address.city}, {address.state}, {address.country}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p className={styles.checkoutAddressHint}>
                      Previous delivery addresses will appear here after your first order.
                    </p>
                  )}
                  <div className={styles.checkoutAddressFields}>
                    <label className={styles.checkoutAddressField}>
                      <span>Address label</span>
                      <select
                        name="deliveryAddressLabel"
                        value={deliveryAddress.label}
                        onChange={(event) => updateDeliveryAddress('label', event.target.value)}
                      >
                        <option>Home</option>
                        <option>Work</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label className={styles.checkoutAddressField}>
                      <span>Recipient name</span>
                      <input
                        autoComplete="name"
                        maxLength={120}
                        name="recipient"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        value={deliveryAddress.recipient}
                        onChange={(event) => updateDeliveryAddress('recipient', event.target.value)}
                      />
                    </label>
                    <label className={styles.checkoutAddressField}>
                      <span>Delivery phone</span>
                      <input
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={24}
                        name="deliveryPhone"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        type="tel"
                        value={deliveryAddress.phone}
                        onChange={(event) => updateDeliveryAddress('phone', event.target.value)}
                      />
                    </label>
                    <label className={`${styles.checkoutAddressField} ${styles.checkoutAddressFullWidth}`}>
                      <span>Street address</span>
                      <input
                        autoComplete="street-address"
                        maxLength={300}
                        minLength={5}
                        name="deliveryAddress"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        value={deliveryAddress.address}
                        onChange={(event) => updateDeliveryAddress('address', event.target.value)}
                      />
                    </label>
                    <label className={styles.checkoutAddressField}>
                      <span>City</span>
                      <input
                        autoComplete="address-level2"
                        maxLength={100}
                        minLength={2}
                        name="deliveryCity"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        value={deliveryAddress.city}
                        onChange={(event) => updateDeliveryAddress('city', event.target.value)}
                      />
                    </label>
                    <label className={styles.checkoutAddressField}>
                      <span>State / Region</span>
                      <input
                        autoComplete="address-level1"
                        maxLength={100}
                        minLength={2}
                        name="deliveryState"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        value={deliveryAddress.state}
                        onChange={(event) => updateDeliveryAddress('state', event.target.value)}
                      />
                    </label>
                    <label className={styles.checkoutAddressField}>
                      <span>Country</span>
                      <input
                        autoComplete="country-name"
                        maxLength={80}
                        minLength={2}
                        name="deliveryCountry"
                        required={Boolean(user) && (deliveryAddressOpen || deliveryAddresses.length === 0)}
                        value={deliveryAddress.country}
                        onChange={(event) => updateDeliveryAddress('country', event.target.value)}
                      />
                    </label>
                    <label className={`${styles.checkoutAddressField} ${styles.checkoutAddressFullWidth}`}>
                      <span>Delivery instructions <span className={styles.checkoutOptional}>(optional)</span></span>
                      <textarea
                        maxLength={500}
                        name="deliveryInstructions"
                        rows={3}
                        value={deliveryAddress.deliveryInstructions}
                        onChange={(event) => updateDeliveryAddress('deliveryInstructions', event.target.value)}
                      />
                    </label>
                  </div>
                  <button
                    className={styles.saveCheckoutAddress}
                    type="button"
                    onClick={persistDeliveryAddress}
                  >
                    Save address to my delivery addresses
                  </button>
                  {checkoutNotice && (
                    <p className={styles.checkoutAddressNotice} role="status">{checkoutNotice}</p>
                  )}
                  </div>
                </details>
              </section>

              <section className={styles.checkoutSection} aria-labelledby="checkout-order-title">
                <h2 id="checkout-order-title"><TabIcon name="cart" /> Your Order</h2>
                <div className={styles.checkoutItems}>
                  {cart.map((item) => (
                    <article className={styles.checkoutItem} key={item.id}>
                      <MealImage src={item.image} alt={item.name} />
                      <div className={styles.checkoutItemInfo}>
                        <strong>{item.name}</strong>
                        <span>{money(item.price)}</span>
                      </div>
                      <div className={styles.quantityControl} aria-label={`${item.name} quantity`}>
                        <button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => changeQuantity(item.id, -1)}>
                          <TabIcon name="minus" />
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => changeQuantity(item.id, 1)}>
                          <TabIcon name="plus" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                <div className={styles.checkoutTotals}>
                  <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
                  <div><span>Delivery Fee</span><strong>{money(deliveryFee)}</strong></div>
                  <div className={styles.checkoutTotal}><span>Total Amount</span><strong>{money(total)}</strong></div>
                </div>
              </section>

              <section className={styles.checkoutSection} aria-labelledby="checkout-payment-title">
                <h2 id="checkout-payment-title"><TabIcon name="bank" /> Payment Method</h2>
                <div className={styles.bankTransferOption}>
                  <span className={styles.selectedPayment}><TabIcon name="checkmark" /></span>
                  <div>
                    <strong>Bank Transfer</strong>
                    <p>Payment instructions and your order reference appear after placing your order.</p>
                  </div>
                  <span className={styles.paymentAvailable}>Available</span>
                </div>
              </section>

              {checkoutError && <p className={styles.checkoutError} role="alert">{checkoutError}</p>}
              <button className={`${styles.checkoutButton} ${styles.placeOrderButton}`} type="submit" disabled={authLoading || checkoutPending}>
                <TabIcon name="checkmark" />
                {authLoading ? 'Checking sign-in…' : checkoutPending ? 'Saving your order…' : 'Place Order'}
              </button>
              <p className={styles.secureCheckout}><span aria-hidden="true">🔒</span> Your order is processed securely.</p>
            </form>
          ) : (
            <EmptyState
              title="Your cart is waiting"
              description="Browse our menu and add something delicious to your order."
              action="Browse Menu"
            />
          )
        )}

        {['pending', 'approved', 'delivered', 'cancelled'].includes(activeTab) && (
          <section className={styles.ordersView} aria-label={heroCopy.firstLine}>
            {visibleOrders.length > 0 ? (
              visibleOrders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))
            ) : activeTab === 'pending' ? (
              <PendingEmptyState />
            ) : activeTab === 'delivered' ? (
              <DeliveredEmptyState />
            ) : (
              <EmptyState
                title={`No ${activeTab} orders`}
                description={`You don’t have any ${activeTab} orders yet. Start with one of your favorites.`}
                action="Browse Menu"
              />
            )}
            {['pending', 'delivered'].includes(activeTab) && (
              <div className={styles.orderEncouragement}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path d="M5 34h38M9 34a15 15 0 0 1 30 0M24 19v-6" />
                  <circle cx="24" cy="10" r="3" />
                  <path d="M4 40h40" />
                </svg>
                <div>
                  <h2>Enjoy your meal!</h2>
                  <p>Thank you for choosing The Taste Bud</p>
                </div>
                <span aria-hidden="true">♡</span>
              </div>
            )}
          </section>
        )}

        {activeTab === 'payment' && (
          selectedOrder ? (
            <section className={styles.paymentView} aria-label="Payment instructions">
              {checkoutNotice && (
                <p
                  className={selectedOrder.whatsappStatus === 'failed'
                    ? styles.checkoutWarning
                    : styles.checkoutSuccess}
                  role="status"
                >
                  {checkoutNotice}
                </p>
              )}
              {selectedOrder.whatsappStatus === 'failed' && (
                <button
                  className={styles.retryNotification}
                  type="button"
                  disabled={checkoutPending}
                  onClick={retryWhatsAppNotification}
                >
                  {checkoutPending ? 'Retrying notification…' : 'Retry admin notification'}
                </button>
              )}
              <article className={styles.paymentOrder}>
                <MealImage src={selectedOrder.items[0].image} alt={selectedOrder.items[0].name} />
                <div className={styles.paymentOrderInfo}>
                  <h2>{selectedOrder.items[0].name}{selectedOrder.items.length > 1 ? ` + ${selectedOrder.items.length - 1} more` : ''}</h2>
                  <p>Order #{selectedOrder.id}</p>
                  <p>{formatDateTime(selectedOrder.createdAt)}</p>
                </div>
                <div className={styles.paymentAmount}>
                  <span>Total Amount</span>
                  <strong>{money(selectedOrder.total)}</strong>
                </div>
              </article>

              <section className={styles.paymentPanel} aria-labelledby="transfer-title">
                <h2 id="transfer-title"><TabIcon name="bank" /> Bank Transfer</h2>
                <p>
                  Please transfer <strong className={styles.transferAmount}>{money(selectedOrder.total)}</strong> to the
                  account below and include your <strong>order code</strong> in the narration.
                </p>
                <div className={styles.bankAccount}>
                  <span className={styles.bankMark} aria-hidden="true">W</span>
                  <div>
                    <span>Bank</span>
                    <strong>Wema Bank</strong>
                  </div>
                  <div>
                    <span>Account Number</span>
                    <strong>0123 4567 8901</strong>
                  </div>
                </div>
                <div className={styles.orderReference}>
                  <p>Use this Order Code in your Narration:</p>
                  <strong>{selectedOrder.id}</strong>
                  <small>Use the code exactly as shown so we can identify your payment.</small>
                </div>
              </section>

              {selectedOrder.deliveryAddress && (
                <section className={styles.paymentNotesSection} aria-labelledby="payment-delivery-title">
                  <h2 id="payment-delivery-title"><TabIcon name="delivery" /> Delivery Address</h2>
                  <p>
                    <strong>{selectedOrder.deliveryAddress.recipient}</strong>
                    {' · '}{selectedOrder.deliveryAddress.phone}
                  </p>
                  <p>
                    {selectedOrder.deliveryAddress.address}, {selectedOrder.deliveryAddress.city},
                    {' '}{selectedOrder.deliveryAddress.state}, {selectedOrder.deliveryAddress.country}
                  </p>
                  {selectedOrder.deliveryAddress.deliveryInstructions && (
                    <p>Instructions: {selectedOrder.deliveryAddress.deliveryInstructions}</p>
                  )}
                </section>
              )}

              <section className={styles.paymentNotesSection} aria-labelledby="payment-notes-title">
                <h2 id="payment-notes-title"><span aria-hidden="true">!</span> Important Notes:</h2>
                <ul className={styles.paymentNotes}>
                  <li>Ensure you include the <strong>order code</strong> in the narration.</li>
                  <li>Make payment from the same account used for checkout.</li>
                  <li>Our team will review your payment and update your order status.</li>
                </ul>
              </section>

              <div className={styles.paymentActions}>
                <a href={paymentHref}><span aria-hidden="true">↻</span> I Have Made Payment</a>
                <button type="button" onClick={() => setActiveTab('pending')}>
                  <span aria-hidden="true">←</span> Back to Orders
                </button>
              </div>
            </section>
          ) : (
            <EmptyState
              title="No payment instructions yet"
              description="Place an order first and we’ll show its payment and reference details here."
              action="Browse Menu"
            />
          )
        )}
      </div>

      {activeTab !== 'payment' && activeTab !== 'checkout' && (
        <section className={styles.finalCta} aria-labelledby="order-cta-title">
          <span className={styles.ctaIcon} aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <path d="M5 34h38M9 34a15 15 0 0 1 30 0M24 19v-6" />
              <circle cx="24" cy="10" r="3" />
              <path d="M4 40h40" />
            </svg>
          </span>
          <div>
            <h2 id="order-cta-title">Craving Something Delicious?</h2>
            <p>Order now and let The Taste Bud bring the goodness to you!</p>
          </div>
          <Link to="/delivery">Order for Delivery <span aria-hidden="true">→</span></Link>
        </section>
      )}
      {activeTab !== 'checkout' && <MobileQuickNav active="Orders" />}
    </main>
  )
}

export default Order
