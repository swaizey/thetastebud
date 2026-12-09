import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MealImage from '../../components/MealImage.jsx'
import { useInfiniteList } from '../../hooks/useInfiniteList.js'
import styles from './AdminMenu.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'

const createCategoryValue = '__create_category__'
const emptyDraft = {
  name: '',
  description: '',
  categoryId: '',
  newCategoryName: '',
  price: '',
  imageMediaId: null,
  imageUrl: '',
  imagePreview: '',
  imageFile: null,
  available: true,
  published: true,
}

function groupMenuItems(items) {
  const groups = new Map()
  for (const item of items) {
    const key = `${item.categoryId}:${item.group_name || item.id}`
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        name: item.group_name || item.name,
        category: item.category,
        imageUrl: item.imageUrl,
        description: item.description,
        variants: [],
      }
      groups.set(key, group)
    }
    group.variants.push(item)
  }

  return [...groups.values()].map((group) => {
    const variants = group.variants.sort((first, second) =>
      Number(first.variant_order || 0) - Number(second.variant_order || 0)
      || first.name.localeCompare(second.name))
    return {
      ...group,
      imageUrl: variants.find((variant) => variant.imageUrl)?.imageUrl || group.imageUrl,
      variants,
      minPrice: Math.min(...variants.map((variant) => variant.price)),
      maxPrice: Math.max(...variants.map((variant) => variant.price)),
      orders: variants.reduce((total, variant) => total + variant.orders, 0),
      createdAt: Math.max(...variants.map((variant) => variant.createdAt || 0)),
      available: variants.some((variant) => variant.available),
      publishedCount: variants.filter((variant) => variant.published).length,
    }
  })
}

function MenuIcon({ name }) {
  const paths = {
    meal: <><path d="M3 13h18l-2 7H5z" /><path d="M5 10c1.5-3 3.8-4 7-4s5.5 1 7 4" /></>,
    heart: <path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2z" />,
    cart: <><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    sales: <><path d="M4 20V11h4v9M10 20V5h4v15M16 20V8h4v12" /><path d="m3 9 6-5 4 3 7-5" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    sort: <><path d="M4 6h16M7 12h10M10 18h4" /><path d="m17 9 3 3 3-3" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    edit: <><path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    previous: <path d="m15 18-6-6 6-6" />,
    next: <path d="m9 18 6-6-6-6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    chevron: <path d="m8 10 4 4 4-4" />,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function MenuItemModal({
  modal,
  draft,
  categories,
  setDraft,
  onClose,
  onSave,
  onDelete,
  onImageUpload,
  imageError,
  formError,
  onFormChange,
  isReadingImage,
  saving,
}) {
  const imageInputRef = useRef(null)
  const selectedImage = draft.imagePreview || draft.imageUrl
  const categoryChoices = categories.filter((category) => Number(category.is_active) === 1)

  return (
    <div className={styles.modalBackdrop} onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="menu-modal-title">
        <div className={styles.modalHeading}>
          <h2 id="menu-modal-title">
            {modal.type === 'add' ? 'Add Menu Item' : modal.type === 'edit' ? 'Edit Menu Item' : 'Archive Menu Item'}
          </h2>
          <button type="button" aria-label="Close dialog" onClick={onClose}><MenuIcon name="close" /></button>
        </div>

        {(modal.type === 'add' || modal.type === 'edit') && (
          <form className={styles.itemForm} onSubmit={onSave} onChange={onFormChange}>
            <label>Item name
              <input autoFocus minLength={2} maxLength={100} required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label>Description
              <textarea minLength={5} maxLength={500} required rows="3" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <div className={styles.formColumns}>
              <label>Category
                <select
                  required
                  value={draft.categoryId}
                  onChange={(event) => {
                    const categoryId = event.target.value
                    setDraft((current) => ({
                      ...current,
                      categoryId,
                      newCategoryName: categoryId === createCategoryValue ? current.newCategoryName : '',
                    }))
                  }}
                >
                  <option value="" disabled>Choose a category</option>
                  {categoryChoices.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                  <option value={createCategoryValue}>Other — create a new category</option>
                </select>
              </label>
              <label>Price (₦)
                <input required min="1" max="1000000" step="1" type="number" inputMode="numeric" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} />
              </label>
            </div>
            {draft.categoryId === createCategoryValue && (
              <label>New category name
                <input
                  autoFocus
                  required
                  minLength={1}
                  maxLength={80}
                  value={draft.newCategoryName}
                  onChange={(event) => setDraft({ ...draft, newCategoryName: event.target.value })}
                />
                <small>This category will be created when you save the menu item.</small>
              </label>
            )}
            <div className={styles.photoField}>
              <span>Photo</span>
              <div className={styles.imageChoices}>
                <MealImage className={styles.itemImage} src={selectedImage} alt="" />
                <button
                  className={styles.uploadImageButton}
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={isReadingImage}
                >
                  {isReadingImage ? 'Loading…' : 'Upload image'}
                </button>
                <input
                  ref={imageInputRef}
                  className={styles.srOnly}
                  type="file"
                  accept="image/*"
                  aria-label="Upload a menu item image from this device"
                  tabIndex={-1}
                  onChange={onImageUpload}
                />
              </div>
              <small className={styles.imageHint}>Choose an image from this device (up to 5 MB).</small>
              {imageError && <p className={styles.imageError} role="alert">{imageError}</p>}
            </div>
            {formError && <p className={styles.formError} role="alert">{formError}</p>}
            <label className={styles.stockToggle}>
              <input type="checkbox" checked={draft.available} onChange={(event) => setDraft({ ...draft, available: event.target.checked })} />
              Available to order
            </label>
            <label className={styles.stockToggle}>
              <input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} />
              Published on the customer menu
            </label>
            <div className={styles.modalActions}>
              <button className={styles.cancelButton} type="button" onClick={onClose}>Cancel</button>
              <button className={styles.primaryButton} type="submit" disabled={isReadingImage || saving}>
                {isReadingImage ? 'Loading image…' : saving ? 'Saving…' : modal.type === 'add' ? 'Add Item' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {modal.type === 'delete' && (
          <div className={styles.deleteConfirmation}>
            <p>Archive <strong>{modal.item.name}</strong>? This removes it from the customer menu without deleting its order history.</p>
            {formError && <p className={styles.formError} role="alert">{formError}</p>}
            <div className={styles.modalActions}>
              <button className={styles.cancelButton} type="button" onClick={onClose}>Cancel</button>
              <button className={styles.deleteButton} type="button" onClick={onDelete} disabled={saving}>{saving ? 'Archiving…' : 'Archive Item'}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function AdminMenu() {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [requestError, setRequestError] = useState('')
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All Categories')
  const [sortBy, setSortBy] = useState('Popular')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [modal, setModal] = useState({ type: null })
  const [draft, setDraft] = useState(emptyDraft)
  const [imageError, setImageError] = useState('')
  const [formError, setFormError] = useState('')
  const [isReadingImage, setIsReadingImage] = useState(false)
  const imageReaderRef = useRef(null)

  const fetchMenu = useCallback(async () => {
    const [menuItems, categoryResponse] = await Promise.all([
      apiRequestAll('/admin/menu/items'),
      apiRequest('/admin/menu/categories'),
    ])
    return {
      items: menuItems.map((item) => ({
        ...item,
        categoryId: item.category_id,
        price: Number(item.price_minor || 0) / 100,
        imageUrl: item.image_url,
        imageMediaId: item.image_media_id,
        available: Number(item.is_available) === 1,
        published: Number(item.is_published) === 1,
        featured: Number(item.is_featured) === 1,
        orders: Number(item.order_count || 0),
        createdAt: Date.parse(item.created_at),
        description: item.description || '',
      })),
      categories: categoryResponse.data,
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchMenu()
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setCategories(result.categories)
        setRequestError('')
      })
      .catch((error) => {
        if (active) setRequestError(error.message || 'Unable to load current menu data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchMenu])

  const refreshMenu = async () => {
    setLoading(true)
    setRequestError('')
    try {
      const result = await fetchMenu()
      setItems(result.items)
      setCategories(result.categories)
    } catch (error) {
      setRequestError(error.message || 'Unable to load current menu data.')
    } finally {
      setLoading(false)
    }
  }

  const groupedItems = useMemo(() => groupMenuItems(items), [items])
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matches = groupedItems.filter((group) => {
      const matchesQuery =
        !query
        || group.name.toLowerCase().includes(query)
        || group.description.toLowerCase().includes(query)
        || group.variants.some((variant) => variant.name.toLowerCase().includes(query))
      const matchesCategory = categoryFilter === 'All Categories' || group.category === categoryFilter
      return matchesQuery && matchesCategory
    })

    return matches.sort((first, second) => {
      if (sortBy === 'Price: Low to High') return first.minPrice - second.minPrice
      if (sortBy === 'Price: High to Low') return second.maxPrice - first.maxPrice
      if (sortBy === 'Name: A to Z') return first.name.localeCompare(second.name)
      if (sortBy === 'Newest First') return (second.createdAt || 0) - (first.createdAt || 0)
      return second.orders - first.orders
    })
  }, [groupedItems, search, categoryFilter, sortBy])

  const filterKey = JSON.stringify([search, categoryFilter, sortBy])
  const {
    visibleItems,
    hasMore,
    loadMore,
    sentinelRef,
  } = useInfiniteList(filteredItems, filterKey)
  const visibleVariantIds = visibleItems.flatMap((group) => group.variants.map((item) => item.id))
  const allVisibleSelected = visibleVariantIds.length > 0 &&
    visibleVariantIds.every((id) => selectedIds.has(id))

  const openAdd = () => {
    imageReaderRef.current?.abort()
    imageReaderRef.current = null
    setImageError('')
    setFormError('')
    setIsReadingImage(false)
    setDraft({
      ...emptyDraft,
      categoryId: categories.find((category) => Number(category.is_active) === 1)?.id || '',
    })
    setModal({ type: 'add' })
  }

  const openEdit = (item) => {
    imageReaderRef.current?.abort()
    imageReaderRef.current = null
    setImageError('')
    setFormError('')
    setIsReadingImage(false)
    const activeCategory = categories.find((category) => Number(category.is_active) === 1)
    const itemCategoryIsActive = categories.some((category) =>
      category.id === item.categoryId && Number(category.is_active) === 1)
    setDraft({
      name: item.name,
      description: item.description,
      categoryId: itemCategoryIsActive ? item.categoryId : activeCategory?.id || '',
      newCategoryName: '',
      price: String(item.price),
      imageMediaId: item.imageMediaId,
      imageUrl: item.imageUrl,
      imagePreview: '',
      imageFile: null,
      available: item.available,
      published: item.published,
    })
    setModal({ type: 'edit', item })
  }

  const closeModal = () => {
    imageReaderRef.current?.abort()
    imageReaderRef.current = null
    setIsReadingImage(false)
    setImageError('')
    setFormError('')
    setModal({ type: null })
  }

  const uploadImage = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setImageError('Choose a valid image file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError('The image must be 5 MB or smaller.')
      return
    }

    imageReaderRef.current?.abort()
    setImageError('')
    setIsReadingImage(true)

    const reader = new FileReader()
    imageReaderRef.current = reader
    reader.onload = () => {
      if (imageReaderRef.current !== reader) return

      if (typeof reader.result !== 'string') {
        setImageError('The selected image could not be loaded.')
      } else {
        setDraft((current) => ({
          ...current,
          imagePreview: reader.result,
          imageFile: file,
        }))
      }

      imageReaderRef.current = null
      setIsReadingImage(false)
    }
    reader.onerror = () => {
      if (imageReaderRef.current !== reader) return
      imageReaderRef.current = null
      setIsReadingImage(false)
      setImageError('The selected image could not be loaded.')
    }
    reader.readAsDataURL(file)
  }

  const saveItem = async (event) => {
    event.preventDefault()
    if (isReadingImage) return

    const name = draft.name.trim()
    const description = draft.description.trim()
    const price = Number(draft.price)
    const newCategoryName = draft.newCategoryName.trim()
    if (name.length < 2 || description.length < 5 || !draft.price.trim() || !Number.isFinite(price) || price <= 0) {
      setFormError('Enter a name, description, and valid positive price.')
      return
    }
    if (price > 1_000_000) {
      setFormError('Price cannot exceed ₦1,000,000.')
      return
    }

    let categoryId = draft.categoryId
    if (categoryId === createCategoryValue) {
      if (!newCategoryName || newCategoryName.length > 80) {
        setFormError('Enter a category name between 1 and 80 characters.')
        return
      }
      const existingCategory = categories.find((category) =>
        category.name.trim().toLowerCase() === newCategoryName.toLowerCase())
      if (existingCategory) {
        if (Number(existingCategory.is_active) !== 1) {
          setFormError('That category already exists but is inactive. Choose an active category.')
          return
        }
        categoryId = existingCategory.id
      }
    }

    if (!categoryId) {
      setFormError('Choose an active menu category.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      if (categoryId === createCategoryValue) {
        const nextSortOrder = categories.reduce(
          (maximum, category) => Math.max(maximum, Number(category.sort_order) || 0),
          0,
        ) + 1
        const categoryResponse = await apiRequest('/admin/menu/categories', {
          method: 'POST',
          body: JSON.stringify({ name: newCategoryName, sortOrder: nextSortOrder, isActive: true }),
        })
        categoryId = categoryResponse.data.id
        setCategories((current) => [
          ...current,
          { id: categoryId, name: newCategoryName, is_active: 1 },
        ])
        setDraft((current) => ({
          ...current,
          categoryId,
          newCategoryName: '',
        }))
      }

      let imageMediaId = draft.imageMediaId
      if (draft.imageFile) {
        const media = await apiRequest('/admin/media/menu', {
          method: 'POST',
          headers: { 'Content-Type': draft.imageFile.type },
          body: draft.imageFile,
        })
        imageMediaId = media.data.id
      }

      const payload = {
        categoryId,
        name,
        description,
        priceMinor: Math.round(price * 100),
        imageMediaId: imageMediaId || null,
        isAvailable: draft.available,
        isPublished: draft.published,
        isFeatured: modal.type === 'edit' ? modal.item.featured : false,
      }
      if (modal.type === 'edit') {
        await apiRequest(`/admin/menu/items/${modal.item.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiRequest('/admin/menu/items', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      setSortBy('Newest First')
      closeModal()
      await refreshMenu()
    } catch (error) {
      setFormError(error.message || 'Unable to save this menu item.')
    } finally {
      setSaving(false)
    }
  }

  const deleteItem = async () => {
    setSaving(true)
    setFormError('')
    try {
      await apiRequest(`/admin/menu/items/${modal.item.id}`, { method: 'DELETE' })
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(modal.item.id)
        return next
      })
      closeModal()
      await refreshMenu()
    } catch (error) {
      setFormError(error.message || 'Unable to archive this menu item.')
    } finally {
      setSaving(false)
    }
  }

  const toggleItem = (itemId) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const toggleGroup = (group) => {
    const variantIds = group.variants.map((item) => item.id)
    setSelectedIds((current) => {
      const next = new Set(current)
      const allGroupSelected = variantIds.every((id) => current.has(id))
      variantIds.forEach((id) => {
        if (allGroupSelected) next.delete(id)
        else next.add(id)
      })
      return next
    })
  }

  const toggleVisibleItems = () => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) visibleVariantIds.forEach((id) => next.delete(id))
      else visibleVariantIds.forEach((id) => next.add(id))
      return next
    })
  }

  const totalOrders = items.reduce((total, item) => total + item.orders, 0)
  const totalMeals = groupedItems.length
  const availableMeals = groupedItems.filter((group) => group.available).length
  const publishedMeals = groupedItems.filter((group) => group.publishedCount > 0).length

  return (
    <main className={styles.menuPage}>
      {requestError && <p role="alert">{requestError}</p>}
      {loading && <p role="status">Loading current production menu…</p>}
      <button type="button" onClick={refreshMenu} disabled={loading}>Refresh data</button>
      <section className={styles.menuMetrics} aria-label="Menu summary">
        <article className={styles.metricCard}>
          <span className={`${styles.metricIcon} ${styles.peach}`}><MenuIcon name="meal" /></span>
          <strong>{totalMeals}</strong><span>Total Menu Meals</span>
          <MenuIcon name="meal" />
        </article>
        <article className={styles.metricCard}>
          <span className={`${styles.metricIcon} ${styles.pink}`}><MenuIcon name="heart" /></span>
          <strong>{availableMeals}</strong><span>Available Meals</span>
          <MenuIcon name="heart" />
        </article>
        <article className={styles.metricCard}>
          <span className={`${styles.metricIcon} ${styles.yellow}`}><MenuIcon name="cart" /></span>
          <strong>{totalOrders.toLocaleString('en-NG')}</strong><span>Items Sold</span>
          <MenuIcon name="cart" />
        </article>
        <article className={styles.metricCard}>
          <span className={`${styles.metricIcon} ${styles.green}`}><MenuIcon name="sales" /></span>
          <strong>{publishedMeals}</strong><span>Published Meals</span>
          <MenuIcon name="sales" />
        </article>
      </section>

      <section className={styles.menuManagement} aria-label="Manage menu items">
        <div className={styles.toolbar}>
          <label className={styles.searchBox}>
            <MenuIcon name="search" />
            <span className={styles.srOnly}>Search menu items</span>
            <input
              type="search"
              placeholder="Search menu items..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
            />
          </label>
          <label className={styles.selectWrap}>
            <span className={styles.srOnly}>Filter by category</span>
            <select
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value)
              }}
            >
              <option>All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.name}>{category.name}</option>
              ))}
            </select>
            <MenuIcon name="chevron" />
          </label>
          <label className={styles.selectWrap}>
            <MenuIcon name="sort" />
            <span className={styles.srOnly}>Sort menu items</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option>Popular</option>
              <option>Price: Low to High</option>
              <option>Price: High to Low</option>
              <option>Name: A to Z</option>
              <option>Newest First</option>
            </select>
            <MenuIcon name="chevron" />
          </label>
          <button className={styles.addButton} type="button" onClick={openAdd} disabled={loading}>
            <MenuIcon name="plus" /> Add Menu Item
          </button>
        </div>

        <div className={styles.menuCardsWrap}>
          <div className={styles.cardListToolbar}>
            <label>
              <input
                type="checkbox"
                aria-label="Select all visible meals and their options"
                checked={allVisibleSelected}
                onChange={toggleVisibleItems}
              />
              <span>Select visible meals</span>
            </label>
            <span>Showing {visibleItems.length} of {filteredItems.length} meals</span>
          </div>
          {visibleItems.length > 0 ? (
            <div className={styles.menuCardGrid}>
              {visibleItems.map((group) => {
                const allGroupSelected = group.variants.every((item) => selectedIds.has(item.id))
                const someGroupSelected = group.variants.some((item) => selectedIds.has(item.id))
                const allPublished = group.publishedCount === group.variants.length
                const publishedLabel = allPublished
                  ? 'Published'
                  : group.publishedCount > 0
                    ? 'Partially Published'
                    : 'Unpublished'
                const publishedClass = allPublished
                  ? styles.publishedBadge
                  : group.publishedCount > 0
                    ? styles.mixedBadge
                    : styles.unpublishedBadge
                const formattedPrice = (price) => new Intl.NumberFormat('en-NG', {
                  style: 'currency',
                  currency: 'NGN',
                  maximumFractionDigits: 0,
                }).format(price)

                return (
                  <article
                    className={`${styles.menuCard} ${someGroupSelected ? styles.menuCardSelected : ''}`}
                    key={group.key}
                  >
                    <header className={styles.menuCardHeader}>
                      <label className={styles.cardSelect}>
                        <input
                          type="checkbox"
                          aria-label={`Select all options for ${group.name}`}
                          checked={allGroupSelected}
                          onChange={() => toggleGroup(group)}
                        />
                        <span>Select meal</span>
                      </label>
                      <span className={publishedClass}>{publishedLabel}</span>
                    </header>
                    <MealImage className={styles.menuCardImage} src={group.imageUrl} alt="" />
                    <div className={styles.menuCardContent}>
                      <span className={styles.menuCardCategory}>{group.category}</span>
                      <h3>{group.name}</h3>
                      <strong className={styles.menuCardPrice}>
                        {group.minPrice === group.maxPrice
                          ? formattedPrice(group.minPrice)
                          : `${formattedPrice(group.minPrice)} – ${formattedPrice(group.maxPrice)}`}
                      </strong>
                      <p className={styles.menuCardDescription}>{group.description}</p>
                      <div className={styles.menuCardMeta}>
                        <span className={`${styles.statusBadge} ${group.available ? styles.available : styles.outOfStock}`}>
                          <span aria-hidden="true" />{group.available ? 'Available' : 'Out of Stock'}
                        </span>
                        <span className={styles.orders}>
                          <MenuIcon name="cart" /> {group.orders} orders
                        </span>
                      </div>
                      {group.variants.length > 1 ? (
                        <details className={styles.variantOptions}>
                          <summary>{group.variants.length} measurement options</summary>
                          <ul className={styles.variantList}>
                            {group.variants.map((item) => (
                              <li className={styles.variantRow} key={item.id}>
                                <div className={styles.variantHeading}>
                                  <label className={styles.cardSelect}>
                                    <input
                                      type="checkbox"
                                      aria-label={`Select ${group.name} ${item.variant_label || 'option'}`}
                                      checked={selectedIds.has(item.id)}
                                      onChange={() => toggleItem(item.id)}
                                    />
                                    <span>{item.variant_label || 'Standard option'}</span>
                                  </label>
                                  <strong>{formattedPrice(item.price)}</strong>
                                </div>
                                <div className={styles.variantMeta}>
                                  <span className={`${styles.statusBadge} ${item.available ? styles.available : styles.outOfStock}`}>
                                    <span aria-hidden="true" />{item.available ? 'Available' : 'Out of Stock'}
                                  </span>
                                  <span className={item.published ? styles.publishedBadge : styles.unpublishedBadge}>
                                    {item.published ? 'Published' : 'Unpublished'}
                                  </span>
                                  <span className={styles.orders}>{item.orders} orders</span>
                                </div>
                                <div className={`${styles.menuCardActions} ${styles.variantActions}`}>
                                  <button type="button" onClick={() => openEdit(item)}>
                                    <MenuIcon name="edit" /> Edit option
                                  </button>
                                  <button
                                    className={styles.deleteAction}
                                    type="button"
                                    onClick={() => setModal({ type: 'delete', item })}
                                  >
                                    <MenuIcon name="trash" /> Archive
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <div className={styles.variantSingle}>
                          <div className={styles.variantHeading}>
                            <label className={styles.cardSelect}>
                              <input
                                type="checkbox"
                                aria-label={`Select ${group.name}`}
                                checked={allGroupSelected}
                                onChange={() => toggleGroup(group)}
                              />
                              <span>{group.variants[0].variant_label || 'Standard option'}</span>
                            </label>
                            <strong>{formattedPrice(group.variants[0].price)}</strong>
                          </div>
                          <div className={`${styles.menuCardActions} ${styles.variantActions}`}>
                            <button type="button" onClick={() => openEdit(group.variants[0])}>
                              <MenuIcon name="edit" /> Edit
                            </button>
                            <button
                              className={styles.deleteAction}
                              type="button"
                              onClick={() => setModal({ type: 'delete', item: group.variants[0] })}
                            >
                              <MenuIcon name="trash" /> Archive
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className={styles.emptyResult}>No menu items match your search.</p>
          )}
          {hasMore && (
            <div className={styles.infiniteControls} ref={sentinelRef}>
              <button type="button" onClick={loadMore}>Load more meals</button>
            </div>
          )}
        </div>
      </section>

      {modal.type !== null && (
        <MenuItemModal
          modal={modal}
          draft={draft}
          categories={categories}
          setDraft={setDraft}
          onClose={closeModal}
          onSave={saveItem}
          onDelete={deleteItem}
          onImageUpload={uploadImage}
          imageError={imageError}
          formError={formError}
          onFormChange={() => setFormError('')}
          isReadingImage={isReadingImage}
          saving={saving}
        />
      )}
    </main>
  )
}

export default AdminMenu
