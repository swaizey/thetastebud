import heroFood from '../../assets/partyjollof.png'
import AccountSidebar from './AccountSidebar.jsx'
import styles from './Profile.module.css'
import { useAccountProfile } from '../../hooks/useAccountProfile.js'

function ProfilePageShell({
  active,
  title,
  description,
  mobileApp = false,
  chatMode = false,
  className = '',
  children,
}) {
  const { profile } = useAccountProfile()
  const [firstWord, ...titleWords] = title.split(' ')

  return (
    <main
      className={`${styles.page} ${mobileApp ? styles.mobileAppPage : ''} ${chatMode ? styles.chatPage : ''} ${className}`}
    >
      <section className={styles.hero} aria-label={title}>
        <img className={styles.heroImage} src={heroFood} alt="" />
        <div className={styles.heroShade} />
        <div className={styles.heroContent}>
          <h1>My <span>{firstWord} {titleWords.join(' ')}</span></h1>
          <p>{description}</p>
        </div>
      </section>
      <div className={styles.dashboard}>
        <AccountSidebar profile={profile} active={active} />
        <div className={`${styles.mainColumn} ${chatMode ? styles.chatMainColumn : ''}`}>{children}</div>
      </div>
    </main>
  )
}

export default ProfilePageShell
