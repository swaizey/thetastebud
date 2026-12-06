import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import styles from './MobileQuickNav.module.css'

function QuickLinkIcon({ name }) {
  const paths = {
    Home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    Orders: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    Chat: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3.1A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" /></>,
    Profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  }

  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

function MobileQuickNav({ active }) {
  const { user } = useAuth()
  const destinations = [
    { name: 'Home', to: '/home' },
    { name: 'Orders', to: '/order' },
    { name: 'Chat', to: '/messages' },
    { name: 'Profile', to: user ? '/profile' : '/login' },
  ]

  return (
    <nav className={styles.mobileQuickNav} aria-label="Quick navigation">
      {destinations.map(({ name, to }) => (
        <Link
          className={name === active ? styles.quickNavActive : ''}
          key={name}
          to={to}
          aria-current={name === active ? 'page' : undefined}
        >
          <span className={styles.quickNavIcon}><QuickLinkIcon name={name} /></span>
          <span>{name}</span>
        </Link>
      ))}
    </nav>
  )
}

export default MobileQuickNav
