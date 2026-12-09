import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import PasswordStrength from '../../components/PasswordStrength.jsx'
import { apiRequest } from '../../utils/api.js'
import { isPasswordStrongEnough } from '../../utils/passwordPolicy.js'
import styles from './Login.module.css'

function PasswordSetupRequired() {
  const { refreshUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!isPasswordStrongEnough(password)) {
      setError('Use at least 5 characters, including a number and a special character.')
      return
    }
    if (password !== confirmation) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await apiRequest('/auth/password/setup', {
        method: 'POST',
        body: JSON.stringify({ newPassword: password }),
      })
      await refreshUser()
      const destination = typeof location.state?.from === 'string'
        && location.state.from.startsWith('/')
        && location.state.from !== '/password-setup'
        ? location.state.from
        : '/profile'
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to update your password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={styles.loginPanel}>
      <section className={styles.card} aria-labelledby="password-setup-title">
        <p className={styles.kicker}>Account security</p>
        <h1 id="password-setup-title">Choose a new password</h1>
        <p className={styles.subtitle}>
          Your administrator provided a temporary password. Create a new password to continue.
        </p>
        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>
            <span>New password</span>
            <div className={styles.inputWrap}>
              <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                type="password"
                autoComplete="new-password"
                minLength={5}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          </label>
          <PasswordStrength password={password} />
          <label className={styles.field}>
            <span>Confirm new password</span>
            <div className={styles.inputWrap}>
              <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                type="password"
                autoComplete="new-password"
                minLength={5}
                maxLength={128}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </div>
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={submitting}>
            {submitting ? 'Updating password…' : 'Set new password'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default PasswordSetupRequired
