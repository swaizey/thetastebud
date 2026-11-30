import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import heroFood from '../../assets/partyjollof.png'
import logo from '../../assets/logo.png'
import { useAuth } from '../../context/AuthContext.jsx'
import { apiRequest } from '../../utils/api.js'
import styles from '../Login/Login.module.css'

function isAdmin(user) {
  return user?.roles?.some((role) => role === 'admin' || role === 'super_admin') ?? false
}

function AdminLogin() {
  const { logout, refreshUser, user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const requestedPath = location.state?.from
  const returnTo = typeof requestedPath === 'string' && /^\/admin(?:\/|$)/.test(requestedPath)
    ? requestedPath
    : '/admin'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAdmin(user)) navigate(returnTo, { replace: true })
  }, [navigate, returnTo, user])

  const signIn = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await apiRequest('/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      })
      const signedInUser = await refreshUser()
      if (!isAdmin(signedInUser)) {
        await logout()
        setError('Administrator access could not be verified.')
        return
      }
      navigate(returnTo, { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.visual}>
        <img src={heroFood} alt="" className={styles.visualImage} />
        <div className={styles.visualShade} />
        <div className={styles.visualContent}>
          <Link to="/" className={styles.brand} aria-label="The Taste Bud home">
            <img src={logo} alt="The Taste Bud by Joy" />
          </Link>
          <p className={styles.tagline}>Administrator<br /><span>Portal</span></p>
          <p className={styles.caption}>Secure access for your Taste Bud team.</p>
        </div>
      </div>

      <section className={styles.loginPanel} aria-labelledby="admin-login-title">
        <div className={styles.card}>
          <Link to="/" className={styles.cardBrand} aria-label="The Taste Bud home">
            <img src={logo} alt="The Taste Bud by Joy" />
          </Link>
          <p className={styles.kicker}>Administrator access</p>
          <h1 id="admin-login-title">Admin Sign In</h1>
          <p className={styles.subtitle}>
            Enter the full name, email, phone, and password registered for your administrator account.
          </p>

          <form className={styles.form} onSubmit={signIn}>
            <label className={styles.field}>
              <span>Full name</span>
              <div className={styles.inputWrap}>
                <span aria-hidden="true" />
                <input
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </div>
            </label>
            <label className={styles.field}>
              <span>Email address</span>
              <div className={styles.inputWrap}>
                <span aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </label>
            <label className={styles.field}>
              <span>Phone number</span>
              <div className={styles.inputWrap}>
                <span aria-hidden="true" />
                <input
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={24}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
            </label>
            <label className={styles.field}>
              <span>Password</span>
              <div className={styles.inputWrap}>
                <span aria-hidden="true" />
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.submit} type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <p className={styles.switchMode}><Link to="/login">Customer sign in</Link></p>
        </div>
      </section>
    </main>
  )
}

export default AdminLogin
