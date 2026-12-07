import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import styles from './Home.module.css'
import MealImage from '../../components/MealImage.jsx'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import agoyinSpecial from '../../assets/agoyinspecial.png'
import catererImage from '../../assets/caterer.png'
import cateringChef from '../../assets/dishes-optimized.jpg'
import cocktailDrinks from '../../assets/cocktailsp.png'
import customerOne from '../../assets/customer.png'
import customerTwo from '../../assets/customer2.png'
import ewaAgoyin from '../../assets/ewa agoyin.png'
import fastShippingIcon from '../../assets/fast-shipping.png'
import grilledBeef from '../../assets/grilledbeef.png'
import heroVideo from '../../assets/home-hero.mp4'
import plainPasta from '../../assets/plainpasta.png'
import customerThree from '../../assets/story-ken.jpg'
import { menuProducts } from '../../data/menuProducts.js'
import { readCart, saveCart } from '../../utils/orderStorage.js'

const menuCategories = [
  { name: 'Local Favorites', description: 'Traditional & hearty', image: agoyinSpecial },
  { name: 'Swallows', description: 'Soft & satisfying', image: ewaAgoyin },
  { name: 'Pasta', description: 'Comfort in every bite', image: plainPasta },
  { name: 'Grills', description: 'Perfectly spiced', image: grilledBeef },
  { name: 'Snacks & Drinks', description: 'Tasty & refreshing', image: cocktailDrinks },
]

const cateringEvents = [
  'Weddings & Engagements',
  'Birthdays & Parties',
  'Corporate Events',
  'Private Functions',
  'And more...',
]

const testimonials = [
  {
    quote: 'The food was delicious, and everyone at the table wanted seconds. We will be back!',
    customer: 'Food lover',
    image: customerOne,
  },
  {
    quote: 'Delivery arrived right on time, and every bite was as good as the last.',
    customer: 'Delivery customer',
    image: customerTwo,
  },
  {
    quote: 'The team made our event feel effortless. The food and service were wonderful.',
    customer: 'Catering client',
    image: customerThree,
  },
]

const featuredProduct = menuProducts.find(({ id }) => id === 'jollof-rice-with-chicken')
const mobileMenuProducts = ['grilled-fish', 'pasta-special']
  .map((id) => menuProducts.find((product) => product.id === id))
  .filter(Boolean)

function Home() {
  const navigate = useNavigate()
  const [mobileSearch, setMobileSearch] = useState('')
  const [cartNotice, setCartNotice] = useState('')

  const searchMenu = (event) => {
    event.preventDefault()
    navigate('/menu', { state: { search: mobileSearch.trim() } })
  }

  const addToCart = (product) => {
    const cart = readCart()
    const existingItem = cart.find((item) => item.id === product.id)
    saveCart(existingItem
      ? cart.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
      : [...cart, { ...product, quantity: 1 }])
    setCartNotice(`${product.name} added to your order.`)
  }

  return (
    <main className={styles.page}>
      <div className={styles.mobileSearch}>
        <form className={styles.mobileSearchForm} role="search" onSubmit={searchMenu}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 4 4" />
          </svg>
          <label className={styles.screenReaderOnly} htmlFor="mobile-home-search">Search meals</label>
          <input
            id="mobile-home-search"
            type="search"
            placeholder="Search for delicious meals..."
            value={mobileSearch}
            onChange={(event) => setMobileSearch(event.target.value)}
          />
        </form>
      </div>

      <section className={styles.mobileFeatured} aria-label="Featured dish">
        <MealImage className={styles.mobileFeaturedImage} src={featuredProduct.image} alt="" fetchPriority="high" />
        <span className={styles.popularBadge}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2.5c.5 4-3 4.5-2 7.5-1.6-.7-2.2-2-2-3.5C6 9 5 12 5 14.5a7 7 0 0 0 14 0c0-4-2.5-8.8-5.5-12Z" /></svg>
          Popular
        </span>
        <div className={styles.mobileFeaturedText}>
          <h1>{featuredProduct.name}</h1>
          <strong>₦{featuredProduct.price.toLocaleString('en-NG')}</strong>
        </div>
        <button
          className={styles.mobileAddButton}
          type="button"
          aria-label={`Add ${featuredProduct.name} to cart`}
          onClick={() => addToCart(featuredProduct)}
        >
          <span aria-hidden="true">+</span>
        </button>
      </section>

      <p className={styles.screenReaderOnly} role="status" aria-live="polite">{cartNotice}</p>

      <section className={styles.mobileMenu} aria-labelledby="mobile-menu-title">
        <div className={styles.mobileMenuHeading}>
          <h2 id="mobile-menu-title">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d="M8 27h32l-3 9H11zM12 25a12 12 0 0 1 24 0M24 13V9m0 0a3 3 0 1 0-3-3" />
              <path d="M7 39h34" />
            </svg>
            Our Menu
          </h2>
          <Link to="/menu">See All <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.mobileProductRail}>
          {mobileMenuProducts.map((product) => (
            <article className={styles.mobileProductCard} key={product.id}>
              <Link to="/menu" state={{ search: product.name }} aria-label={`View ${product.name}`}>
                <MealImage src={product.image} alt="" loading="lazy" />
                <strong>{product.name}</strong>
              </Link>
              <span className={styles.mobileProductPrice}>₦{product.price.toLocaleString('en-NG')}</span>
              <button
                type="button"
                aria-label={`Add ${product.name} to cart`}
                onClick={() => addToCart(product)}
              >
                <span aria-hidden="true">+</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      <Link className={styles.mobileDeliveryBanner} to="/delivery">
        <img src={fastShippingIcon} alt="" />
        <span>Fast &amp; Reliable<strong>Delivery</strong></span>
        <span className={styles.deliveryArrow} aria-hidden="true">→</span>
      </Link>

      <MobileQuickNav active="Home" />

      <section className={styles.hero} aria-labelledby="hero-title">
        <video
          className={styles.backgroundVideo}
          src={heroVideo}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className={styles.overlay} />

        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>Catering · Food delivery · More</p>
          <h1 id="hero-title">
            Good Food.
            <br />
            <span>Beautiful Moments.</span>
          </h1>
          <p className={styles.description}>
            From delicious meals to unforgettable celebrations, The Taste Bud by Joy brings you
            the best in taste, quality, and service.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryAction} to="/order">
              Order Food Now <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.secondaryAction} to="/catering">
              Book Catering
            </Link>
          </div>
        </div>

        <p className={styles.signature} aria-hidden="true">
          Taste the
          <br />
          Joy!
        </p>
      </section>

      <section className={styles.benefits} aria-label="Why choose The Taste Bud by Joy">
        <ul className={styles.benefitList}>
          <li className={styles.benefitItem}>
            <img className={styles.benefitIcon} src={fastShippingIcon} alt="" aria-hidden="true" />
            <h2>Fast Delivery</h2>
            <p>Hot meals, delivered with care</p>
          </li>
          <li className={styles.benefitItem}>
            <svg className={styles.benefitIcon} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 18h18M5 18a7 7 0 0 1 14 0" />
              <path d="M12 11V8" />
              <circle cx="12" cy="6" r="1.5" />
            </svg>
            <h2>Premium Catering</h2>
            <p>For all occasions</p>
          </li>
          <li className={styles.benefitItem}>
            <svg className={styles.benefitIcon} viewBox="0 0 24 24" aria-hidden="true">
              <path d="m12 3 8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z" />
              <path d="m8.5 11.5 2.3 2.3 4.7-5" />
            </svg>
            <h2>Quality Assured</h2>
            <p>Fresh &amp; healthy meals</p>
          </li>
          <li className={styles.benefitItem}>
            <svg className={styles.benefitIcon} viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M8 14s1.3 3 4 3 4-3 4-3" />
              <path d="M8.5 9.5h.01M15.5 9.5h.01" />
            </svg>
            <h2>Customer Focused</h2>
            <p>Your satisfaction, our joy</p>
          </li>
        </ul>
      </section>

      <section className={styles.menuSection} aria-labelledby="menu-title">
        <div className={styles.menuIntro}>
          <p className={styles.sectionLabel}>Our Menu</p>
          <h2 id="menu-title">A Delightful Selection</h2>
          <p>
            From local favourites to tasty treats, explore our delicious menu made with love.
          </p>
          <Link className={styles.menuAction} to="/menu">
            View Full Menu <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className={styles.menuCards}>
          {menuCategories.map(({ name, description, image }) => (
            <Link
              className={styles.menuCard}
              key={name}
              to="/menu"
              aria-label={`${name}: ${description}`}
            >
              <img className={styles.menuCardImage} src={image} alt="" loading="lazy" />
              <span className={styles.menuCardText}>
                <strong>{name}</strong>
                <small>{description}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className={styles.cateringSection} aria-labelledby="catering-title">
        <img
          className={styles.cateringImage}
          src={cateringChef}
          alt="A Taste Bud by Joy chef presenting a covered dish"
          loading="lazy"
        />
        <div className={styles.cateringContent}>
          <div className={styles.cateringCopy}>
            <p className={styles.cateringLabel}>Catering Services</p>
            <h2 id="catering-title">
              Make Your Event
              <br />
              <span>Extra Special</span>
            </h2>
            <p>
              From weddings to birthdays, corporate events and private gatherings, we cater to
              your needs with style and excellence.
            </p>
            <Link className={styles.cateringAction} to="/catering">
              Book Catering Now <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ul className={styles.cateringEvents}>
            {cateringEvents.map((event) => (
              <li key={event}>
                <span aria-hidden="true">✓</span>
                {event}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.aboutSection} aria-labelledby="about-title">
        <div className={styles.aboutCopy}>
          <p className={styles.sectionLabel}>About Us</p>
          <h2 id="about-title">The Taste Bud by Joy</h2>
          <p>
            We are passionate about great food and exceptional service. Our mission is to bring
            you delicious meals, whether at your table or at your event.
          </p>
          <Link className={styles.menuAction} to="/about">
            Learn More <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className={styles.aboutVisual}>
          <img
            className={styles.aboutImage}
            src={catererImage}
            alt="A Taste Bud by Joy chef presenting a covered dish"
            loading="lazy"
          />
        </div>

        <ul className={styles.aboutHighlights} aria-label="Our values">
          <li className={styles.aboutHighlight}>
            <span className={styles.aboutIcon}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12a4 4 0 1 1 2.5-7.1 4.5 4.5 0 0 1 8.2 1.3 3.5 3.5 0 0 1 2.3 6.6V20H5z" />
                <path d="M9 20v-4h6v4" />
              </svg>
            </span>
            <span>Expert Chefs</span>
          </li>
          <li className={styles.aboutHighlight}>
            <span className={styles.aboutIcon}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m12 3 9 9-9 9-9-9z" />
                <path d="m8 12 4-5 4 5-4 5z" />
              </svg>
            </span>
            <span>Premium Quality</span>
          </li>
          <li className={styles.aboutHighlight}>
            <span className={styles.aboutIcon}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2z" />
              </svg>
            </span>
            <span>Always With You</span>
          </li>
        </ul>
      </section>

      <section className={styles.reviewsSection} aria-labelledby="reviews-title">
        <div className={styles.reviewsInner}>
          <div className={styles.reviewsIntro}>
            <p>What our clients say</p>
            <h2 id="reviews-title">Happy Customers</h2>
          </div>
          <div className={styles.reviewList}>
            {testimonials.map(({ quote, customer, image }) => (
              <article className={styles.reviewCard} key={customer}>
                <p className={styles.reviewStars} aria-label="5 out of 5 stars">
                  ★★★★★
                </p>
                <blockquote>{quote}</blockquote>
                <div className={styles.reviewCustomer}>
                  <img src={image} alt="" loading="lazy" />
                  <p>{customer}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

export default Home
