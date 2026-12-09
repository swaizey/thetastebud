function parseDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function dayDifference(date, now) {
  const dateDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const nowDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((nowDay - dateDay) / 86_400_000)
}

export function formatDateTime(value, { relative = true, includeTime = true } = {}) {
  const date = parseDate(value)
  if (!date) return '—'

  const weekday = date.toLocaleDateString('en-NG', { weekday: 'long' })
  const now = new Date()
  const daysAgo = dayDifference(date, now)
  let dateLabel

  if (relative && daysAgo === 0) {
    dateLabel = 'Today'
  } else if (relative && daysAgo === 1) {
    dateLabel = `1 day ago, ${weekday}`
  } else if (relative && daysAgo > 1 && daysAgo < 7) {
    dateLabel = `${daysAgo} days ago, ${weekday}`
  } else {
    dateLabel = date.toLocaleDateString('en-NG', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
    })
  }

  if (!includeTime) return dateLabel

  const time = date
    .toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s?(AM|PM)$/i, (_, period) => ` ${period.toLowerCase()}`)
  return `${dateLabel} · ${time}`
}
