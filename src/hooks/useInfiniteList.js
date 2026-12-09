import { useCallback, useEffect, useRef, useState } from 'react'

export function useInfiniteList(items, resetKey, pageSize = 12) {
  const [page, setPage] = useState({ key: '', count: pageSize })
  const sentinelRef = useRef(null)
  const visibleCount = page.key === resetKey ? page.count : pageSize
  const visibleItems = items.slice(0, visibleCount)
  const hasMore = visibleCount < items.length

  const loadMore = useCallback(() => {
    setPage((current) => {
      const currentCount = current.key === resetKey ? current.count : pageSize
      return {
        key: resetKey,
        count: Math.min(currentCount + pageSize, items.length),
      }
    })
  }, [items.length, pageSize, resetKey])

  useEffect(() => {
    if (!hasMore || !sentinelRef.current || !('IntersectionObserver' in window)) return undefined

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore()
    }, { rootMargin: '300px 0px' })
    observer.observe(sentinelRef.current)
    return () => observer.disconnect()
  }, [hasMore, loadMore])

  return { visibleItems, hasMore, loadMore, sentinelRef }
}
