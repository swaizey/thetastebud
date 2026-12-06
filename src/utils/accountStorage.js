import { initialProfile } from '../pages/Profile/profileData.js'

const FAVORITES_KEY = 'tastebud-favorites'
const ADDRESSES_KEY = 'tastebud-addresses'
const PROFILE_KEY_PREFIX = 'tastebud-profile:'

export const initialFavoriteIds = ['agoyin-special', 'fried-plantain', 'grilled-chicken']

function readArray(key, fallback) {
  const value = window.localStorage.getItem(key)
  if (value === null) return fallback

  const parsedValue = JSON.parse(value)
  if (!Array.isArray(parsedValue)) {
    throw new TypeError(`Saved data for ${key} must be an array.`)
  }

  return parsedValue
}

export function readFavorites() {
  return readArray(FAVORITES_KEY, initialFavoriteIds)
}

export function saveFavorites(favorites) {
  window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
}

export function readProfile(userId) {
  const value = window.localStorage.getItem(`${PROFILE_KEY_PREFIX}${userId}`)
  if (value === null) return null

  const profile = JSON.parse(value)
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new TypeError('Saved profile data must be an object.')
  }
  return profile
}

export function saveProfile(userId, profile) {
  window.localStorage.setItem(`${PROFILE_KEY_PREFIX}${userId}`, JSON.stringify(profile))
}

export function createDefaultAddress(profile = initialProfile) {
  return {
    id: 'home-address',
    label: 'Home',
    recipient: profile.name,
    phone: profile.phone,
    address: profile.address,
    city: profile.city,
    state: profile.state,
    country: profile.country,
    isDefault: true,
  }
}

function addressesStorageKey(userId) {
  if (!userId) return null
  return `${ADDRESSES_KEY}:${encodeURIComponent(userId)}`
}

function normalizedAddressPart(value) {
  return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

export function sameDeliveryAddress(left, right) {
  return ['address', 'city', 'state', 'country']
    .every((field) => normalizedAddressPart(left?.[field]) === normalizedAddressPart(right?.[field]))
}

export function deduplicateAddresses(addresses) {
  const unique = []
  for (const address of addresses) {
    if (!address || typeof address !== 'object' || Array.isArray(address)) {
      throw new TypeError('Saved address data must contain address objects.')
    }

    const duplicateIndex = unique.findIndex((saved) => sameDeliveryAddress(saved, address))
    if (duplicateIndex < 0) {
      unique.push(address)
      continue
    }

    unique[duplicateIndex] = {
      ...address,
      ...unique[duplicateIndex],
      isDefault: unique[duplicateIndex].isDefault || address.isDefault,
    }
  }
  return unique
}

export function readAddresses(userId) {
  const key = addressesStorageKey(userId)
  return key ? deduplicateAddresses(readArray(key, [])) : []
}

export function saveAddresses(userId, addresses) {
  const key = addressesStorageKey(userId)
  if (!key) throw new Error('Cannot save delivery addresses without an authenticated user.')
  window.localStorage.setItem(key, JSON.stringify(deduplicateAddresses(addresses)))
}
