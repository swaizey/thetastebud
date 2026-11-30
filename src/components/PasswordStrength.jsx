import { getPasswordRequirements } from '../utils/passwordPolicy.js'
import styles from './PasswordStrength.module.css'

export default function PasswordStrength({ password }) {
  const requirements = getPasswordRequirements(password)
  const strongEnough = requirements.every((requirement) => requirement.met)

  return (
    <div className={styles.feedback}>
      {password && (
        <p className={strongEnough ? styles.strong : styles.weak} aria-live="polite">
          Password is {strongEnough ? 'strong enough' : 'weak'}
        </p>
      )}
      <ul>
        {requirements.map((requirement) => (
          <li key={requirement.id} className={requirement.met ? styles.met : ''}>
            <span aria-hidden="true">{requirement.met ? '✓' : '•'}</span>
            {requirement.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
