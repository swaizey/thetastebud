import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import styles from './Menu.module.css'
import { readCart, saveCart } from '../../utils/orderStorage'
import { useFavorites } from '../../hooks/useFavorites.js'
import heroDish from '../../assets/partyjollof.png'
import { menuProducts as products } from '../../data/menuProducts'
import { apiRequest, apiRequestAll } from '../../utils/api.js'
import { animateMealToCart } from '../../utils/mealCartAnimation.js'

const MENU_PAGE_SIZE = 24
const categories = [
  'All',
  'Local Favorites',
  'Swallows',
  'Pasta',
  'Grills',
  'Snacks & Drinks',
]

function mapApiProduct(item) {
  return {
    id: item.id,
    name: item.name,
    groupName: item.group_name || null,
    variantLabel: item.variant_label || '',
    variantOrder: Number(item.variant_order || 0),
    isAvailable: Number(item.is_available) !== 0,
    description: item.description || '',
    category: item.category,
    categoryId: item.category_id,
    price: Number(item.price_minor || 0) / 100,
    image: item.image_url || null,
  }
}

function groupApiProducts(products) {
  const groups = new Map()
  for (const product of products) {
    const key = `${product.categoryId}:${product.groupName || product.id}`
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        id: product.id,
        name: product.groupName || product.name,
        description: product.description,
        category: product.category,
        image: product.image,
        variants: [],
      }
      groups.set(key, group)
    }
    group.variants.push(product)
  }
  return [...groups.values()]
}

function groupFallbackProducts(products) {
  return products.map((product) => ({
    key: product.id,
    id: product.id,
    name: product.name,
    description: product.description,
    category: product.category,
    image: product.image,
    variants: [{ ...product, isAvailable: true, variantLabel: '' }],
  }))
}

function formatVariantLabel(label) {
  return label.replace(/\bL\b/g, 'Lt')
}

function CategoryIcon({ category }) {
  const paths = {
    All: <><path d="M5 3v5M8 3v5M11 3v5M8 8v13M17 3c-2 2-2 5 0 7v11" /></>,
    'Local Favorites': <path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2z" />,
    Swallows: <><path d="M3 13h18l-2 6H5z" /><path d="M5 10c1.5-3 3.8-4 7-4s5.5 1 7 4" /></>,
    Pasta: <><path d="M4 5c4 0 4 14 8 14S16 5 20 5" /><path d="M4 9c4 0 4 10 8 10s4-10 8-10" /></>,
    Grills: <><path d="M5 14h14l-2 6H7z" /><path d="M7 11c-2-2 2-3 0-5M12 11c-2-2 2-3 0-5M17 11c-2-2 2-3 0-5" /></>,
    'Snacks & Drinks': <><path d="M5 8h14l-1 13H6z" /><path d="M8 8V5a4 4 0 0 1 8 0v3M9 13h6" /></>,
    Proteins: <><path d="M7 4h10l2 5-3 10H8L5 9z" /><path d="M8 9h8" /></>,
    Stews: <><path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8z" /><path d="M9 8c0-2 1-3 3-3M15 8c0-2-1-3-3-3" /></>,
    Soups: <><path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8z" /><path d="M7 7c1-2 3-2 4 0M13 7c1-2 3-2 4 0" /></>,
    'Christmas: Rice & Wraps': <><path d="M3 13h18l-2 6H5z" /><path d="M5 10c1.5-3 3.8-4 7-4s5.5 1 7 4" /></>,
    'Christmas: Salads': <><circle cx="12" cy="12" r="8" /><path d="M7 13c3 3 7 3 10 0M12 8v8" /></>,
    'Christmas: Pepper Soups': <><path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8z" /><path d="M8 8c0-2 1-3 3-3M14 8c0-2 1-3 3-3" /></>,
  }

  const icon = paths[category] || paths.All

  return (
    <svg className={styles.categoryIcon} viewBox="0 0 24 24" aria-hidden="true">
      {icon}
    </svg>
  )
}

function Menu() {
  const location = useLocation()
  const [activeCategory, setActiveCategory] = useState('All')
  const [apiCategories, setApiCategories] = useState([])
  const [categoryError, setCategoryError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [selectedVariants, setSelectedVariants] = useState({})
  const [search, setSearch] = useState(() => (
    typeof location.state?.search === 'string' ? location.state.search : ''
  ))
  const [debouncedSearch, setDebouncedSearch] = useState(() => (
    typeof location.state?.search === 'string' ? location.state.search : ''
  ))
  const [retryKey, setRetryKey] = useState(0)
  const [menuPage, setMenuPage] = useState({
    queryKey: '',
    products: [],
    offset: 0,
    hasMore: false,
    mode: 'loading',
    loadingMore: false,
    error: '',
  })
  const [fallbackPage, setFallbackPage] = useState({ queryKey: '', count: MENU_PAGE_SIZE })
  const pageSentinelRef = useRef(null)
  const pageRequestRef = useRef(0)
  const loadingMoreRef = useRef(false)
  const {
    favorites,
    loading: favoritesLoading,
    saving: favoritesSaving,
    error: favoritesError,
    isAuthenticated,
    toggleFavorite,
  } = useFavorites()
  const [savedCart] = useState(() => readCart())
  const [cart, setCart] = useState(() =>
    Object.fromEntries(savedCart.map(({ id, quantity }) => [id, quantity])),
  )
  const [cartProducts, setCartProducts] = useState(() =>
    Object.fromEntries(savedCart.map((item) => [item.id, item])),
  )

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    apiRequest('/menu/categories')
      .then((categoryResponse) => {
        if (!Array.isArray(categoryResponse.data)) {
          throw new TypeError('Menu categories response must be an array.')
        }
        if (active) {
          setApiCategories(categoryResponse.data)
          setActiveCategory((current) => (
            current === 'All' || categoryResponse.data.some((category) => category.name === current)
              ? current
              : 'All'
          ))
        }
      })
      .catch((requestError) => {
        if (active) {
          setCategoryError(requestError.message || 'Menu categories could not be loaded.')
          setActiveCategory('All')
        }
      })
    return () => { active = false }
  }, [])

  const searchTerm = debouncedSearch.trim().slice(0, 100)
  const selectedCategory = apiCategories.find((category) => category.name === activeCategory)
  const selectedCategoryId = selectedCategory?.id || ''
  const queryKey = JSON.stringify([activeCategory, searchTerm, retryKey])
  const categoryNames = apiCategories.length
    ? ['All', ...apiCategories.map((category) => category.name)]
    : categories

  useEffect(() => {
    let active = true
    const requestId = ++pageRequestRef.current
    loadingMoreRef.current = false
    const filters = new URLSearchParams()
    if (selectedCategoryId) filters.set('categoryId', selectedCategoryId)
    if (searchTerm) filters.set('search', searchTerm)
    const params = new URLSearchParams(filters)
    params.set('limit', String(MENU_PAGE_SIZE))
    params.set('offset', '0')
    const menuPath = `/menu/items?${params.toString()}`
    const allMenuPath = `/menu/items${filters.toString() ? `?${filters.toString()}` : ''}`

    apiRequest(menuPath)
      .then(async (response) => {
        if (!Array.isArray(response.data)) {
          throw new TypeError('Menu response must be an array.')
        }
        const supportsGroupPagination =
          typeof response.meta?.hasMore === 'boolean'
          && Number.isInteger(response.meta?.nextOffset)
        const menuRows = supportsGroupPagination
          ? response.data
          : await apiRequestAll(allMenuPath)
        if (!active || pageRequestRef.current !== requestId) return
        const pageProducts = menuRows.map(mapApiProduct)
        setMenuPage({
          queryKey,
          products: pageProducts,
          offset: supportsGroupPagination ? response.meta.nextOffset : pageProducts.length,
          hasMore: supportsGroupPagination ? response.meta.hasMore : false,
          mode: 'api',
          loadingMore: false,
          error: '',
        })
        setCartProducts((current) => ({
          ...current,
          ...Object.fromEntries(pageProducts.map((product) => [product.id, product])),
        }))
      })
      .catch((requestError) => {
        if (!active || pageRequestRef.current !== requestId) return
        setMenuPage({
          queryKey,
          products: [],
          offset: 0,
          hasMore: false,
          mode: 'fallback',
          loadingMore: false,
          error: requestError.message || 'The live menu could not be loaded.',
        })
      })

    return () => { active = false }
  }, [queryKey, searchTerm, selectedCategoryId])

  const pageIsCurrent = menuPage.queryKey === queryKey
  const isLoadingProducts = !pageIsCurrent || menuPage.mode === 'loading'
  const usingApi = pageIsCurrent && menuPage.mode === 'api'
  const usingFallback = pageIsCurrent && menuPage.mode === 'fallback'
  const fallbackProducts = products.filter((product) => {
    const matchesCategory =
      activeCategory === 'All' || product.category === activeCategory
    const query = searchTerm.toLowerCase()
    const matchesSearch =
      !query
      || product.name.toLowerCase().includes(query)
      || product.description.toLowerCase().includes(query)

    return matchesCategory && matchesSearch
  })
  const fallbackVisibleCount = fallbackPage.queryKey === queryKey
    ? fallbackPage.count
    : MENU_PAGE_SIZE
  const visibleProducts = usingApi
    ? groupApiProducts(menuPage.products)
    : usingFallback
      ? groupFallbackProducts(fallbackProducts.slice(0, fallbackVisibleCount))
      : []
  const hasMoreProducts = usingApi
    ? menuPage.hasMore
    : usingFallback && fallbackVisibleCount < fallbackProducts.length

  useEffect(() => {
    const cartItems = Object.entries(cart)
      .map(([id, quantity]) => cartProducts[id] ? { ...cartProducts[id], quantity } : null)
      .filter(Boolean)
    if (cartItems.length === Object.keys(cart).length) saveCart(cartItems)
  }, [cart, cartProducts])

  const loadMore = useCallback(async (retry = false) => {
    if (loadingMoreRef.current) return

    if (usingFallback) {
      const currentCount = fallbackPage.queryKey === queryKey
        ? fallbackPage.count
        : MENU_PAGE_SIZE
      setFallbackPage({ queryKey, count: currentCount + MENU_PAGE_SIZE })
      return
    }

    if (!usingApi || !menuPage.hasMore || (menuPage.error && !retry)) return
    loadingMoreRef.current = true
    const requestId = pageRequestRef.current
    setMenuPage((current) => current.queryKey === queryKey
      ? { ...current, loadingMore: true, error: '' }
      : current)

    const params = new URLSearchParams()
    if (selectedCategoryId) params.set('categoryId', selectedCategoryId)
    if (searchTerm) params.set('search', searchTerm)
    params.set('limit', String(MENU_PAGE_SIZE))
    params.set('offset', String(menuPage.offset))

    try {
      const response = await apiRequest(`/menu/items?${params.toString()}`)
      if (!Array.isArray(response.data)) {
        throw new TypeError('Menu response must be an array.')
      }
      if (typeof response.meta?.hasMore !== 'boolean' || !Number.isInteger(response.meta?.nextOffset)) {
        throw new TypeError('Menu pagination response is invalid.')
      }
      if (pageRequestRef.current !== requestId) return
      const nextProducts = response.data.map(mapApiProduct)
      setMenuPage((current) => current.queryKey === queryKey
        ? {
          ...current,
          products: [...current.products, ...nextProducts],
          offset: response.meta.nextOffset,
          hasMore: response.meta.hasMore,
          loadingMore: false,
          error: '',
        }
        : current)
      setCartProducts((current) => ({
        ...current,
        ...Object.fromEntries(nextProducts.map((product) => [product.id, product])),
      }))
    } catch (requestError) {
      if (pageRequestRef.current === requestId) {
        setMenuPage((current) => current.queryKey === queryKey
          ? {
            ...current,
            loadingMore: false,
            error: requestError.message || 'More meals could not be loaded.',
          }
          : current)
      }
    } finally {
      if (pageRequestRef.current === requestId) loadingMoreRef.current = false
    }
  }, [
    fallbackPage,
    menuPage,
    queryKey,
    searchTerm,
    selectedCategoryId,
    usingApi,
    usingFallback,
  ])

  useEffect(() => {
    if (!hasMoreProducts || !pageSentinelRef.current || !('IntersectionObserver' in window)) {
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore()
    }, { rootMargin: '400px 0px' })
    observer.observe(pageSentinelRef.current)
    return () => observer.disconnect()
  }, [hasMoreProducts, loadMore])

  const addToCart = (product) => {
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }))
    setCartProducts((current) => ({ ...current, [product.id]: product }))
  }

  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0)

  return (
    <main className={styles.page}>
      <section className={styles.mobileTitle} aria-labelledby="mobile-menu-title">
        <h1 id="mobile-menu-title">All Meals</h1>
        <p>Delicious meals, made with love <span aria-hidden="true">❤️</span></p>
      </section>
      <section className={styles.hero} aria-labelledby="menu-hero-title">
        <img className={styles.heroImage} src={heroDish} alt="" fetchPriority="high" />
        <div className={styles.heroOverlay} />
        <div className={styles.heroContent}>
          <p className={styles.heroEyebrow}>Fresh from our kitchen</p>
          <h1 id="menu-hero-title">
            Our
            <br />
            <span>Menu</span>
          </h1>
          <p>Delicious meals, perfectly prepared for every occasion.</p>
        </div>
        <span className={`${styles.heroCircle} ${styles.heroCircleOne}`} aria-hidden="true" />
        <span className={`${styles.heroCircle} ${styles.heroCircleTwo}`} aria-hidden="true" />
      </section>

      <div className={styles.content}>
        <div className={styles.mobileToolbar}>
          <label className={styles.mobileSearchBox}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" />
            </svg>
            <span className={styles.srOnly}>Search meals</span>
            <input
              type="search"
              placeholder="Search meals..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            className={styles.filterToggle}
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="menu-category-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" />
            </svg>
            Filter
          </button>
        </div>

        <nav
          className={`${styles.categoryBar} ${filtersOpen ? '' : styles.categoryBarCollapsed}`}
          id="menu-category-filters"
          aria-label="Filter menu by category"
        >
          {categoryNames.map((category) => (
            <button
              className={`${styles.categoryButton} ${activeCategory === category ? styles.categoryActive : ''}`}
              key={category}
              type="button"
              aria-pressed={activeCategory === category}
              onClick={() => setActiveCategory(category)}
            >
              <CategoryIcon category={category} />
              <span>{category}</span>
            </button>
          ))}
        </nav>
        {categoryError && (
          <p className={styles.loadError} role="status">
            Meal categories could not be loaded: {categoryError}
          </p>
        )}

        <section className={styles.menuSection} aria-labelledby="menu-section-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.sectionEyebrow}>Our delicious menu</p>
              <h2 id="menu-section-title">Taste the Goodness</h2>
            </div>
            <label className={styles.searchBox}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m16 16 4 4" />
              </svg>
              <span className={styles.srOnly}>Search for a dish</span>
              <input
                type="search"
                placeholder="Search for a dish..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>

          {cartCount > 0 && (
            <p className={styles.cartStatus} role="status" aria-live="polite">
              {cartCount} {cartCount === 1 ? 'item' : 'items'} added to your order
            </p>
          )}
          {favoritesError && (
            <p className={styles.loadError} role="status">
              {!isAuthenticated
                ? <>Please <Link to="/login">sign in</Link> to save favorites to your account.</>
                : favoritesError}
            </p>
          )}

          {isLoadingProducts ? (
            <p className={styles.loadState} role="status">Loading meals…</p>
          ) : visibleProducts.length > 0 ? (
            <div className={styles.productGrid}>
              {visibleProducts.map((meal) => {
                const selectedVariantId = selectedVariants[meal.key]
                const selectedVariant = meal.variants.find((variant) => variant.id === selectedVariantId)
                  || meal.variants.find((variant) => variant.isAvailable)
                  || meal.variants[0]
                const favoriteVariant = meal.variants[0]
                const isFavorite = favorites.includes(favoriteVariant.id)
                const quantityInCart = cart[selectedVariant.id] || 0

                return (
                  <article className={styles.productCard} key={meal.key}>
                    <div className={styles.productImageWrap}>
                      <Link
                        className={styles.productImageLink}
                        to={`/menu/${selectedVariant.id}`}
                        aria-label={`View details for ${meal.name}`}
                      >
                        <MealImage
                          className={styles.productImage}
                          src={meal.image}
                          alt={meal.name}
                          loading="lazy"
                          data-meal-image=""
                        />
                      </Link>
                      <button
                        className={`${styles.favoriteButton} ${isFavorite ? styles.favoriteActive : ''}`}
                        type="button"
                        disabled={favoritesLoading || favoritesSaving}
                        aria-label={`${isFavorite ? 'Remove' : 'Add'} ${meal.name} ${isFavorite ? 'from' : 'to'} favorites`}
                        aria-pressed={isFavorite}
                        onClick={() => toggleFavorite({ ...favoriteVariant, name: meal.name })}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2z" />
                        </svg>
                      </button>
                    </div>
                    <div className={styles.productDetails}>
                      <h3>
                        <Link className={styles.productNameLink} to={`/menu/${selectedVariant.id}`}>
                          {meal.name}
                        </Link>
                      </h3>
                      <strong className={styles.productPrice}>
                        ₦{selectedVariant.price.toLocaleString('en-NG')}
                      </strong>
                      <p>{meal.description}</p>
                      {meal.variants.some((variant) => variant.variantLabel) && (
                        <label className={styles.variantSelector}>
                          <span>Choose size</span>
                          <select
                            aria-label={`Choose a measurement for ${meal.name}`}
                            value={selectedVariant.id}
                            onChange={(event) => setSelectedVariants((current) => ({
                              ...current,
                              [meal.key]: event.target.value,
                            }))}
                          >
                            {meal.variants.map((variant) => (
                              <option key={variant.id} value={variant.id} disabled={!variant.isAvailable}>
                                {formatVariantLabel(variant.variantLabel)} — ₦{variant.price.toLocaleString('en-NG')}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <div className={styles.productFooter}>
                        <button
                          className={styles.addButton}
                          type="button"
                          disabled={!selectedVariant.isAvailable}
                          aria-label={`Add ${selectedVariant.name} to cart${quantityInCart > 0 ? `; ${quantityInCart} already added` : ''}`}
                          onClick={(event) => {
                            animateMealToCart(event.currentTarget)
                            addToCart(selectedVariant)
                          }}
                        >
                          <span className={styles.addButtonPlus} aria-hidden="true">+</span>
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className={styles.emptyState}>No dishes found. Try another search or category.</p>
          )}
          {usingFallback && menuPage.error && (
            <p className={styles.loadError} role="status">
              The live menu could not be loaded ({menuPage.error}). Showing locally available meals.
              {' '}
              <button type="button" onClick={() => setRetryKey((current) => current + 1)}>
                Retry
              </button>
            </p>
          )}
          {hasMoreProducts && visibleProducts.length > 0 && (
            <div className={styles.infiniteControls} ref={pageSentinelRef}>
              {usingApi && menuPage.loadingMore ? (
                <p role="status">Loading more meals…</p>
              ) : menuPage.error && usingApi ? (
                <p className={styles.loadError} role="alert">
                  {menuPage.error}{' '}
                  <button type="button" onClick={() => loadMore(true)}>Retry loading more</button>
                </p>
              ) : (
                <button type="button" onClick={() => loadMore()}>
                  Load more meals
                </button>
              )}
            </div>
          )}
          {visibleProducts.length > 0 && !hasMoreProducts && (
            <p className={styles.endMessage}>You’ve reached the end of the menu.</p>
          )}
        </section>

        <section className={styles.orderBanner} aria-labelledby="order-banner-title">
          <div>
            <h2 id="order-banner-title">Craving Something Special?</h2>
            <p>Order now and enjoy delicious meals at your convenience.</p>
            <Link to="/order">Order Now <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </div>
      <MobileQuickNav active="Orders" />
    </main>
  )
}

export default Menu
