import { useCallback, useEffect, useRef, useState } from 'react'
import MealImage from '../../components/MealImage.jsx'
import { apiRequest } from '../../utils/api'
import styles from './AdminHomeSlides.module.css'

const emptyDraft = {
  title: '',
  description: '',
  price: '',
  linkPath: '/menu',
  imageMediaId: '',
  imageUrl: '',
  imagePreview: '',
  imageFile: null,
  qualityChoice: '',
}

function formatPrice(priceMinor) {
  return priceMinor == null
    ? ''
    : `₦${(Number(priceMinor) / 100).toLocaleString('en-NG')}`
}

function AdminHomeSlides() {
  const [slides, setSlides] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [error, setError] = useState('')
  const imageInputRef = useRef(null)
  const imageReaderRef = useRef(null)

  const loadSlides = useCallback(async () => {
    const response = await apiRequest('/admin/home/hero-slides')
    setSlides(response.data)
  }, [])

  useEffect(() => {
    let active = true
    apiRequest('/admin/home/hero-slides')
      .then((response) => {
        if (active) setSlides(response.data)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load home slides.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      imageReaderRef.current?.abort()
    }
  }, [])

  const resetDraft = () => {
    imageReaderRef.current?.abort()
    setDraft(emptyDraft)
    setEditingId('')
    setError('')
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  const changeImage = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Images must be 5 MB or smaller.')
      event.target.value = ''
      return
    }

    imageReaderRef.current?.abort()
    const reader = new FileReader()
    imageReaderRef.current = reader
    reader.onload = () => {
      setDraft((current) => ({
        ...current,
        imageFile: file,
        imagePreview: String(reader.result || ''),
        imageMediaId: '',
        qualityChoice: '',
      }))
      setError('')
    }
    reader.onerror = () => setError('The selected image could not be read.')
    reader.readAsDataURL(file)
  }

  const editSlide = (slide) => {
    setEditingId(slide.id)
    setDraft({
      title: slide.title,
      description: slide.description || '',
      price: slide.price_minor == null ? '' : String(Number(slide.price_minor) / 100),
      linkPath: slide.link_path,
      imageMediaId: slide.image_media_id,
      imageUrl: slide.image_url,
      imagePreview: '',
      imageFile: null,
      qualityChoice: '',
    })
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const saveSlide = async (event) => {
    event.preventDefault()
    setError('')
    if (draft.title.trim().length < 2) {
      setError('Enter a dish name with at least 2 characters.')
      return
    }
    if (!draft.imageMediaId && !draft.imageFile) {
      setError('Upload an image for this home slide.')
      return
    }
    if (draft.imageFile?.size > 2 * 1024 * 1024 && !draft.qualityChoice) {
      setError('Choose an image quality option before saving.')
      return
    }
    const price = draft.price.trim() ? Number(draft.price) : null
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000)) {
      setError('Enter a valid price up to ₦1,000,000.')
      return
    }
    const linkPath = draft.linkPath.trim() || '/menu'
    if (!linkPath.startsWith('/') || linkPath.startsWith('//') || linkPath.includes('\\')) {
      setError('Use an internal application path, such as /menu.')
      return
    }

    setSaving(true)
    try {
      let imageMediaId = draft.imageMediaId
      if (draft.imageFile) {
        const qualityQuery = draft.imageFile.size <= 2 * 1024 * 1024
          ? ''
          : draft.qualityChoice === 'reduced'
            ? '?reduceQuality=true'
            : '?keepOriginalQuality=true'
        const media = await apiRequest(`/admin/media/home-hero${qualityQuery}`, {
          method: 'POST',
          headers: { 'Content-Type': draft.imageFile.type },
          body: draft.imageFile,
        })
        imageMediaId = media.data.id
      }

      const payload = {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        priceMinor: price == null ? null : Math.round(price * 100),
        linkPath,
        imageMediaId,
      }
      await apiRequest(
        editingId ? `/admin/home/hero-slides/${editingId}` : '/admin/home/hero-slides',
        { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      )
      await loadSlides()
      resetDraft()
    } catch (requestError) {
      setError(requestError.message || 'Unable to save this home slide.')
    } finally {
      setSaving(false)
    }
  }

  const deleteSlide = async (slide) => {
    if (!window.confirm(`Remove "${slide.title}" from the home slider?`)) return
    setError('')
    try {
      await apiRequest(`/admin/home/hero-slides/${slide.id}`, { method: 'DELETE' })
      if (editingId === slide.id) resetDraft()
      await loadSlides()
    } catch (requestError) {
      setError(requestError.message || 'Unable to remove this home slide.')
    }
  }

  const moveSlide = (index, direction) => {
    const next = [...slides]
    const destination = index + direction
    if (destination < 0 || destination >= next.length) return
    const currentSlide = next[index]
    next[index] = next[destination]
    next[destination] = currentSlide
    setSlides(next)
  }

  const saveOrder = async () => {
    setOrdering(true)
    setError('')
    try {
      await apiRequest('/admin/home/hero-slides/reorder', {
        method: 'POST',
        body: JSON.stringify({ slideIds: slides.map((slide) => slide.id) }),
      })
      await loadSlides()
    } catch (requestError) {
      setError(requestError.message || 'Unable to save slide order.')
      try {
        await loadSlides()
      } catch {
        setError(`${requestError.message || 'Unable to save slide order.'} Refresh the page to reload slides.`)
      }
    } finally {
      setOrdering(false)
    }
  }

  const preview = draft.imagePreview || draft.imageUrl

  return (
    <main className={styles.page}>
      {error && <p className={styles.error} role="alert">{error}</p>}

      <section className={styles.editor} aria-labelledby="home-slide-form-title">
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Homepage</p>
            <h2 id="home-slide-form-title">{editingId ? 'Edit home slide' : 'Add a home slide'}</h2>
          </div>
          {editingId && <button className={styles.secondaryButton} type="button" onClick={resetDraft}>Cancel edit</button>}
        </div>

        <form className={styles.form} onSubmit={saveSlide}>
          <label>
            Dish name
            <input
              required
              minLength={2}
              maxLength={120}
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="e.g. Jollof rice with chicken"
            />
          </label>
          <label>
            Description <span>(optional)</span>
            <textarea
              rows="3"
              maxLength={500}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              placeholder="A short introduction to this dish"
            />
          </label>
          <div className={styles.formRow}>
            <label>
              Price in naira <span>(optional)</span>
              <input
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                placeholder="e.g. 8500"
              />
            </label>
            <label>
              Button link <span>(optional)</span>
              <input
                maxLength={300}
                value={draft.linkPath}
                onChange={(event) => setDraft({ ...draft, linkPath: event.target.value })}
                placeholder="/menu (default)"
              />
            </label>
          </div>

          <div className={styles.imageField}>
            <label htmlFor="home-slide-image">Dish image</label>
            <input
              ref={imageInputRef}
              id="home-slide-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={changeImage}
            />
            <small>JPG, PNG, or WebP; maximum 5 MB.</small>
            {preview && <MealImage className={styles.preview} src={preview} alt="Home slide preview" />}
          </div>

          {draft.imageFile?.size > 2 * 1024 * 1024 && (
            <fieldset className={styles.qualityChoices}>
              <legend>Image is larger than 2 MB. Choose a quality option.</legend>
              <label>
                <input
                  type="radio"
                  name="image-quality"
                  value="reduced"
                  checked={draft.qualityChoice === 'reduced'}
                  onChange={() => setDraft({ ...draft, qualityChoice: 'reduced' })}
                />
                Reduce image quality to optimize loading
              </label>
              <label>
                <input
                  type="radio"
                  name="image-quality"
                  value="original"
                  checked={draft.qualityChoice === 'original'}
                  onChange={() => setDraft({ ...draft, qualityChoice: 'original' })}
                />
                Keep original quality
              </label>
            </fieldset>
          )}

          <button className={styles.primaryButton} type="submit" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to home slider'}
          </button>
        </form>
      </section>

      <section className={styles.listSection} aria-labelledby="home-slides-title">
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Shared across desktop and mobile</p>
            <h2 id="home-slides-title">Home slider</h2>
          </div>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={saveOrder}
            disabled={ordering || slides.length < 2}
          >
            {ordering ? 'Saving order…' : 'Save order'}
          </button>
        </div>

        {loading ? (
          <p role="status">Loading home slides…</p>
        ) : slides.length === 0 ? (
          <p className={styles.emptyState}>No home slides yet. Add a dish above to update the homepage.</p>
        ) : (
          <ol className={styles.slideList}>
            {slides.map((slide, index) => (
              <li className={styles.slideCard} key={slide.id}>
                <MealImage className={styles.slideImage} src={slide.image_url} alt="" loading="lazy" />
                <div className={styles.slideDetails}>
                  <h3>{slide.title}</h3>
                  {slide.description && <p>{slide.description}</p>}
                  {slide.price_minor != null && <strong>{formatPrice(slide.price_minor)}</strong>}
                  <small>{slide.link_path}</small>
                </div>
                <div className={styles.slideActions}>
                  <div className={styles.orderButtons} aria-label={`Order for ${slide.title}`}>
                    <button
                      type="button"
                      aria-label={`Move ${slide.title} up`}
                      disabled={index === 0}
                      onClick={() => moveSlide(index, -1)}
                    >↑</button>
                    <button
                      type="button"
                      aria-label={`Move ${slide.title} down`}
                      disabled={index === slides.length - 1}
                      onClick={() => moveSlide(index, 1)}
                    >↓</button>
                  </div>
                  <button className={styles.secondaryButton} type="button" onClick={() => editSlide(slide)}>Edit</button>
                  <button className={styles.deleteButton} type="button" onClick={() => deleteSlide(slide)}>Remove</button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}

export default AdminHomeSlides
