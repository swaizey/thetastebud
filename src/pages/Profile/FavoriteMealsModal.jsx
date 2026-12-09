import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import MealImage from '../../components/MealImage.jsx'
import styles from './FavoriteMealsModal.module.css'

function FavoriteMealsModal({ favoriteProducts, loading, saving, error, onRemove, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    const previousPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `calc(${window.getComputedStyle(document.body).paddingRight} + ${scrollbarWidth}px)`
    }
    dialogRef.current?.focus()
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return

      const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), a[href]')]
      if (focusable.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
      } else if (document.activeElement === dialogRef.current) {
        event.preventDefault()
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus()
      } else if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault()
        focusable[focusable.length - 1].focus()
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault()
        focusable[0].focus()
      } else if (!dialogRef.current.contains(document.activeElement)) {
        event.preventDefault()
        focusable[0].focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPaddingRight
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [onClose])

  return createPortal(
    <div className={styles.overlay}>
      <button
        className={styles.backdrop}
        type="button"
        aria-label="Close favorite meals"
        onClick={onClose}
      />
      <section
        className={styles.dialog}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="favorite-meals-title"
        tabIndex={-1}
      >
        <header className={styles.header}>
          <div>
            <p>Your saved picks</p>
            <h2 id="favorite-meals-title">Favorite Meals</h2>
          </div>
          <button className={styles.closeButton} type="button" aria-label="Close favorites" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </header>

        {loading ? (
          <p className={styles.status} role="status">Loading your favorite meals…</p>
        ) : error ? (
          <p className={styles.error} role="alert">{error}</p>
        ) : favoriteProducts.length > 0 ? (
          <ul className={styles.list}>
            {favoriteProducts.map((product) => (
              <li className={styles.favorite} key={product.id}>
                <MealImage src={product.image} alt="" />
                <div className={styles.details}>
                  <span>{product.category}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <strong>₦{product.price.toLocaleString('en-NG')}</strong>
                </div>
                <button
                  className={styles.removeButton}
                  type="button"
                  disabled={saving}
                  aria-label={`Remove ${product.name} from favorites`}
                  onClick={() => onRemove(product.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.emptyState}>
            <p>You haven’t saved any favorite meals yet.</p>
            <Link to="/menu" onClick={onClose}>Explore the menu</Link>
          </div>
        )}

        <footer className={styles.footer}>
          <span>{loading ? 'Loading…' : `${favoriteProducts.length} ${favoriteProducts.length === 1 ? 'favorite' : 'favorites'}`}</span>
          <Link to="/menu" onClick={onClose}>Browse menu <span aria-hidden="true">→</span></Link>
        </footer>
      </section>
    </div>,
    document.body,
  )
}

export default FavoriteMealsModal
