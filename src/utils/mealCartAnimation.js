export function animateMealToCart(sourceElement) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const targets = Array.from(document.querySelectorAll('[data-cart-target="stove"]'))
  const target = targets.find((element) => {
    const rect = element.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  })
  const sourceImage =
    sourceElement?.querySelector?.('[data-meal-image]') ||
    sourceElement?.closest('article')?.querySelector('[data-meal-image]') ||
    sourceElement?.closest('main')?.querySelector('[data-meal-main-image]') ||
    sourceElement?.closest('.gallery')?.querySelector('[data-meal-main-image]')

  if (!target || !sourceImage?.getBoundingClientRect) return

  const sourceRect = sourceImage.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  if (!sourceRect.width || !targetRect.width) return

  const image = document.createElement('img')
  image.src = sourceImage.currentSrc || sourceImage.src
  image.alt = ''
  image.setAttribute('aria-hidden', 'true')
  Object.assign(image.style, {
    position: 'fixed',
    left: `${sourceRect.left + sourceRect.width / 2 - 34}px`,
    top: `${sourceRect.top + sourceRect.height / 2 - 34}px`,
    width: '68px',
    height: '68px',
    borderRadius: '50%',
    objectFit: 'cover',
    zIndex: '9999',
    pointerEvents: 'none',
    boxShadow: '0 10px 24px rgb(45 20 10 / 28%)',
  })
  document.body.appendChild(image)

  const startX = sourceRect.left + sourceRect.width / 2
  const startY = sourceRect.top + sourceRect.height / 2
  const endX = targetRect.left + targetRect.width / 2
  const endY = targetRect.top + targetRect.height / 2

  const animation = image.animate([
    { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
    { transform: `translate(${(endX - startX) * 0.55}px, ${(endY - startY) * 0.15}px) scale(.72) rotate(8deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${endX - startX}px, ${endY - startY}px) scale(.12) rotate(16deg)`, opacity: 0.15 },
  ], {
    duration: 650,
    easing: 'cubic-bezier(.18,.75,.28,1)',
    fill: 'forwards',
  })

  target.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.18)', offset: 0.45 },
    { transform: 'scale(1)' },
  ], {
    duration: 520,
    delay: 430,
  })

  animation.finished.finally(() => image.remove())
}
