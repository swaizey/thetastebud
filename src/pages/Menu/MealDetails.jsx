import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import { menuProducts } from '../../data/menuProducts'
import { readCart, saveCart } from '../../utils/orderStorage'
import { animateMealToCart } from '../../utils/mealCartAnimation.js'
import styles from './MealDetails.module.css'

const nutrientRows = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbohydrates', label: 'Carbohydrates', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
  { key: 'fiber', label: 'Fibre', unit: 'g' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
]

function formatPrice(price) {
  return `₦${price.toLocaleString('en-NG')}`
}

function MealDetails() {
  const { mealId } = useParams()
  const product = menuProducts.find((meal) => meal.id === mealId)
  const [cart, setCart] = useState(() =>
    Object.fromEntries(readCart().map(({ id, quantity }) => [id, quantity])),
  )
  const [selectedPhoto, setSelectedPhoto] = useState({ mealId, index: 0 })

  useEffect(() => {
    if (!product) return

    const cartItems = menuProducts
      .filter((meal) => cart[meal.id] > 0)
      .map((meal) => ({ ...meal, quantity: cart[meal.id] }))
    saveCart(cartItems)
  }, [cart, product])

  if (!product) {
    return (
      <main className={styles.page}>
        <section className={styles.notFound}>
          <p className={styles.eyebrow}>The Taste Bud by Joy</p>
          <h1>Meal not found</h1>
          <p>We couldn’t find that meal in our menu.</p>
          <Link className={styles.backToMenu} to="/menu">Back to the menu</Link>
        </section>
        <MobileQuickNav active="Orders" />
      </main>
    )
  }

  const images = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image]
  const selectedImageIndex = selectedPhoto.mealId === mealId ? selectedPhoto.index : 0
  const activeImage = images[selectedImageIndex] || product.image
  const ingredients = Array.isArray(product.ingredients) ? product.ingredients : []
  const nutrition = product.nutrition
    && typeof product.nutrition === 'object'
    && !Array.isArray(product.nutrition)
    ? product.nutrition
    : {}
  const quantityInCart = cart[product.id] || 0
  const similarProducts = menuProducts
    .filter((meal) => meal.id !== product.id)
    .sort((first, second) => (
      Number(second.category === product.category) - Number(first.category === product.category)
    ))
    .slice(0, 4)

  const addToCart = (event) => {
    animateMealToCart(event.currentTarget)
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }))
  }

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link to="/menu">Menu</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <section className={styles.mealHero} aria-labelledby="meal-title">
          <div className={styles.gallery}>
            <div className={styles.mainPhoto}>
              <MealImage src={activeImage} alt={product.name} data-meal-main-image="" />
              <span className={styles.photoCount}>
                Photo {selectedImageIndex + 1} of {images.length}
              </span>
            </div>
            {images.length > 1 && (
              <div className={styles.thumbnails} aria-label={`${product.name} photos`}>
                {images.map((image, index) => (
                  <button
                    className={`${styles.thumbnail} ${index === selectedImageIndex ? styles.thumbnailActive : ''}`}
                    key={`${image}-${index}`}
                    type="button"
                    aria-label={`Show photo ${index + 1} of ${images.length}`}
                    aria-pressed={index === selectedImageIndex}
                    onClick={() => setSelectedPhoto({ mealId, index })}
                  >
                    <MealImage src={image} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.mealSummary}>
            <p className={styles.category}>{product.category}</p>
            <h1 id="meal-title">{product.name}</h1>
            <p className={styles.description}>{product.description}</p>
            <p className={styles.price}>{formatPrice(product.price)}</p>
            <button
              className={styles.addButton}
              type="button"
              aria-label={`Add ${product.name} to cart`}
              onClick={addToCart}
            >
              <span aria-hidden="true">+</span>
              {quantityInCart > 0 ? `Add another · ${quantityInCart} in cart` : 'Add to cart'}
            </button>
            {quantityInCart > 0 && (
              <p className={styles.cartStatus} role="status" aria-live="polite">
                {quantityInCart} {quantityInCart === 1 ? 'item' : 'items'} in your cart
              </p>
            )}
            <dl className={styles.quickFacts}>
              <div>
                <dt>Category</dt>
                <dd>{product.category}</dd>
              </div>
              <div>
                <dt>Photos</dt>
                <dd>{images.length} {images.length === 1 ? 'photo' : 'photos'}</dd>
              </div>
            </dl>
          </div>
        </section>

        <div className={styles.detailsGrid}>
          <section className={styles.infoPanel} aria-labelledby="ingredients-title">
            <p className={styles.eyebrow}>What’s inside</p>
            <h2 id="ingredients-title">Ingredients</h2>
            {ingredients.length > 0 ? (
              <ul className={styles.ingredientList}>
                {ingredients.map((ingredient) => <li key={ingredient}>{ingredient}</li>)}
              </ul>
            ) : (
              <div className={styles.unavailable}>
                <p>Verified ingredient details are not available yet.</p>
                <p>
                  For allergies or dietary questions, please{' '}
                  <Link to="/contact">contact our kitchen</Link> before ordering.
                </p>
              </div>
            )}
          </section>

          <section className={styles.infoPanel} aria-labelledby="nutrition-title">
            <p className={styles.eyebrow}>Know your meal</p>
            <h2 id="nutrition-title">Nutrition</h2>
            <p className={styles.nutritionNote}>Verified nutrition data</p>
            <dl className={styles.nutritionList}>
              {nutrientRows.map(({ key, label, unit }) => {
                const value = nutrition[key]
                const displayValue = typeof value === 'number'
                  ? `${value.toLocaleString('en-NG')} ${unit}`
                  : typeof value === 'string' && value.trim()
                    ? value
                    : 'Not provided'

                return (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{displayValue}</dd>
                  </div>
                )
              })}
            </dl>
            <p className={styles.dataNote}>
              Nutrition information will appear when verified data is available.
            </p>
          </section>
        </div>

        <section className={styles.similarSection} aria-labelledby="similar-title">
          <div className={styles.similarHeading}>
            <div>
              <p className={styles.eyebrow}>You may also enjoy</p>
              <h2 id="similar-title">Similar foods</h2>
            </div>
            <Link to="/menu">Explore the full menu <span aria-hidden="true">→</span></Link>
          </div>
          <div className={styles.similarGrid}>
            {similarProducts.map((meal) => (
              <Link className={styles.similarCard} key={meal.id} to={`/menu/${meal.id}`}>
                <MealImage src={meal.image} alt={meal.name} loading="lazy" />
                <span>{meal.category}</span>
                <h3>{meal.name}</h3>
                <strong>{formatPrice(meal.price)}</strong>
              </Link>
            ))}
          </div>
        </section>
      </div>
      <MobileQuickNav active="Orders" />
    </main>
  )
}

export default MealDetails
