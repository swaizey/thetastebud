import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { apiRequest } from '../../utils/api.js'
import { isPasswordStrongEnough } from '../../utils/passwordPolicy.js'
import PasswordStrength from '../../components/PasswordStrength.jsx'
import styles from '../Login/Login.module.css'

function AdminPasswordSetup() {
  const { logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submitPassword = async (event) => {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmation) {
      setError('Passwords do not match.')
      return
    }
    if (!isPasswordStrongEnough(newPassword, { admin: true })) {
      setError('Use 8–128 characters, including an uppercase letter, a number, and a special character.')
      return
    }

    setSubmitting(true)
    try {
      await apiRequest('/auth/password/setup', {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      })
      await refreshUser()
    } catch (requestError) {
      setError(requestError.message || 'Unable to set your password.')
    } finally {
      setSubmitting(false)
    }
  }

  const signOut = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <main className={styles.loginPanel}>
      <section className={styles.card} aria-labelledby="admin-password-setup-title">
        <p className={styles.kicker}>Account setup</p>
        <h1 id="admin-password-setup-title">Choose a password</h1>
        <p className={styles.subtitle}>
          Set a personal password to complete administrator setup. Use at least 8 characters, an uppercase letter, a number, and a special character.
        </p>
        <form className={styles.form} onSubmit={submitPassword}>
          <label className={styles.field}>
            <span>New password</span>
            <div className={styles.inputWrap}>
              <span aria-hidden="true" />
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
          </label>
          <PasswordStrength password={newPassword} admin />
          <label className={styles.field}>
            <span>Confirm new password</span>
            <div className={styles.inputWrap}>
              <span aria-hidden="true" />
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </div>
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={submitting}>
            {submitting ? 'Saving password…' : 'Set password'}
          </button>
        </form>
        <div className={styles.switchMode}>
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      </section>
    </main>
  )
}

export default AdminPasswordSetup
