export const apiBaseUrl = 'https://api.thetastebudbyjoy.ng/api/v1'

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)

  if (options.body !== undefined && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  const contentType = response.headers.get('Content-Type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'The API request failed.')
    error.status = response.status
    error.code = payload?.error?.code
    error.details = payload?.error?.details
    throw error
  }

  return payload
}

export async function apiRequestAll(path) {
  const pageSize = 100
  const records = []

  for (let offset = 0; ; offset += pageSize) {
    if (offset > 1_000_000) {
      throw new Error(`The API pagination limit was exceeded while loading ${path}.`)
    }

    const separator = path.includes('?') ? '&' : '?'
    const response = await apiRequest(
      `${path}${separator}limit=${pageSize}&offset=${offset}`,
    )
    if (!Array.isArray(response.data)) {
      throw new TypeError(`The API returned an invalid list for ${path}.`)
    }

    records.push(...response.data)
    if (response.data.length < pageSize) return records
  }
}
