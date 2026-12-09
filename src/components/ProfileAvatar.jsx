import { useState } from 'react'
import styles from './ProfileAvatar.module.css'

function ProfileAvatar({ src, className = '' }) {
  const [failedSource, setFailedSource] = useState(null)
  const showImage = Boolean(src && failedSource !== src)

  return (
    <span className={`${styles.avatar} ${className}`}>
      {showImage
        ? <img src={src} alt="" onError={() => setFailedSource(src)} />
        : <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>}
    </span>
  )
}

export default ProfileAvatar
