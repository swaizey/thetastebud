import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { apiRequest } from '../utils/api.js'

function mapFavorite(item) {
  if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') {
    throw new TypeError('Favorites response contains an invalid menu item.')
  }

  const price = Number(item.price_minor)
  if (!Number.isFinite(price)) throw new TypeError('Favorites response contains an invalid price.')

  return {
    id: item.id,
    name: item.name,
    description: item.description || '',
    category: item.category || '',
    price: price / 100,
    image: item.image_url || null,
  }
}

export function useFavorites() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [favoriteState, setFavoriteState] = useState({
    userId: undefined,
    ids: [],
    products: [],
    loading: true,
    error: '',
  })
  const [saving, setSaving] = useState(false)
  const mutationInProgress = useRef(false)
  const hasCurrentUserState = !authLoading && favoriteState.userId === userId

  useEffect(() => {
    let active = true
    if (authLoading) return () => { active = false }

    if (!userId) {
      setFavoriteState({
        userId: null,
        ids: [],
        products: [],
        loading: false,
        error: '',
      })
      return () => { active = false }
    }

    setFavoriteState({
      userId,
      ids: [],
      products: [],
      loading: true,
      error: '',
    })
    apiRequest('/favorites')
      .then((response) => {
        if (!Array.isArray(response.data)) {
          throw new TypeError('Favorites response must be an array.')
        }
        const products = response.data.map(mapFavorite)
        if (active) {
          setFavoriteState({
            userId,
            ids: products.map((product) => product.id),
            products,
            loading: false,
            error: '',
          })
        }
      })
      .catch((requestError) => {
        if (active) {
          setFavoriteState({
            userId,
            ids: [],
            products: [],
            loading: false,
            error: requestError.message || 'Favorite meals could not be loaded.',
          })
        }
      })

    return () => { active = false }
  }, [authLoading, userId])

  const favorites = useMemo(
    () => hasCurrentUserState ? favoriteState.ids : [],
    [favoriteState.ids, hasCurrentUserState],
  )
  const favoriteProducts = useMemo(
    () => hasCurrentUserState ? favoriteState.products : [],
    [favoriteState.products, hasCurrentUserState],
  )
  const loading = authLoading || !hasCurrentUserState || favoriteState.loading
  const error = hasCurrentUserState ? favoriteState.error : ''

  const updateFavorite = useCallback(async (productId, product, shouldAdd) => {
    if (!userId) {
      setFavoriteState((current) => ({
        ...current,
        userId: null,
        error: 'Sign in to save favorite meals.',
      }))
      return
    }
    if (loading || mutationInProgress.current) return

    mutationInProgress.current = true
    setSaving(true)
    try {
      if (shouldAdd) {
        await apiRequest('/favorites', {
          method: 'POST',
          body: JSON.stringify({ menuItemId: productId }),
        })
      } else {
        await apiRequest(`/favorites/${encodeURIComponent(productId)}`, { method: 'DELETE' })
      }

      setFavoriteState((current) => {
        if (current.userId !== userId) return current
        const ids = shouldAdd
          ? current.ids.includes(productId) ? current.ids : [...current.ids, productId]
          : current.ids.filter((id) => id !== productId)
        const products = shouldAdd
          ? current.products.some((item) => item.id === productId)
            ? current.products
            : [...current.products, product]
          : current.products.filter((item) => item.id !== productId)
        return { ...current, ids, products, error: '' }
      })
    } catch (requestError) {
      setFavoriteState((current) => current.userId === userId
        ? { ...current, error: requestError.message || 'Favorite meals could not be saved.' }
        : current)
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }, [loading, userId])

  const toggleFavorite = useCallback((product) => {
    if (!product || typeof product.id !== 'string') {
      throw new TypeError('A menu item is required to update favorites.')
    }
    void updateFavorite(product.id, product, !favorites.includes(product.id))
  }, [favorites, updateFavorite])

  const removeFavorite = useCallback((productId) => {
    void updateFavorite(productId, null, false)
  }, [updateFavorite])

  return {
    favorites,
    favoriteProducts,
    loading,
    saving,
    error,
    isAuthenticated: Boolean(user),
    toggleFavorite,
    removeFavorite,
  }
}
