import { getPasswordRequirements } from '../utils/passwordPolicy.js'
import styles from './PasswordStrength.module.css'

export default function PasswordStrength({ password, admin = false }) {
  const requirements = getPasswordRequirements(password, { admin })
  const metCount = requirements.filter((requirement) => requirement.met).length
  const strongEnough = requirements.every((requirement) => requirement.met)
  const strength = password.length === 0 ? 'Not set' : strongEnough ? 'Strong' : 'Weak'
  const strengthClass = password.length === 0
    ? ''
    : strongEnough
      ? styles.strong
      : styles.weak

  return (
    <div className={styles.feedback}>
      <div className={styles.strengthHeader}>
        <p className={strengthClass} aria-live="polite">Password strength: {strength}</p>
        <span>{metCount}/{requirements.length} requirements</span>
      </div>
      <div
        className={`${styles.meter} ${strongEnough && password ? styles.meterStrong : ''}`}
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={requirements.length}
        aria-valuenow={metCount}
        aria-valuetext={password
          ? `${strength}: ${metCount} of ${requirements.length} requirements met`
          : 'No password entered'}
      >
        {requirements.map((requirement) => (
          <span
            key={requirement.id}
            className={requirement.met ? styles.meterSegmentFilled : styles.meterSegment}
            aria-hidden="true"
          />
        ))}
      </div>
      <p className={styles.hint}>For a strong password, meet every requirement:</p>
      <ul>
        {requirements.map((requirement) => (
          <li
            key={requirement.id}
            className={requirement.met ? styles.met : ''}
            aria-label={`${requirement.label}: ${requirement.met ? 'met' : 'not met'}`}
          >
            <span aria-hidden="true">{requirement.met ? '✓' : '•'}</span>
            {requirement.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
