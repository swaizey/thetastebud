import { useState } from 'react'
import logo from '../assets/logo.png'

function MealImage({ src, alt = '', style, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  const source = typeof src === 'string' && src.trim() ? src : null
  const imageSource = source && source !== failedSource ? source : logo
  const imageStyle = imageSource === logo
    ? { ...(style || {}), objectFit: 'contain' }
    : style

  return (
    <img
      {...props}
      src={imageSource}
      alt={alt}
      style={imageStyle}
      onError={() => setFailedSource(source)}
    />
  )
}

export default MealImage
