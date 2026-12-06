import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ProfilePageShell from '../Profile/ProfilePageShell.jsx'
import styles from './MessagePages.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'
import { MAX_IMAGE_SIZE_BYTES } from '../../utils/videoProcessing.js'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'

function formatSentAt(date) {
  return new Date(date).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatFileSize(size) {
  return size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`
}

function MessageAttachment({ attachment }) {
  const [src, setSrc] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => {
        if (!attachment.url) throw new Error('This image is no longer available.')
        return fetch(attachment.url, { credentials: 'include' })
      })
      .then((response) => {
        if (!response.ok) throw new Error('This image could not be loaded.')
        return response.blob()
      })
      .then((blob) => {
        const objectUrl = URL.createObjectURL(blob)
        if (active) setSrc(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      })
      .catch((error) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'This image could not be loaded.')
      })

    return () => {
      active = false
    }
  }, [attachment.url])

  useEffect(() => () => {
    if (src) URL.revokeObjectURL(src)
  }, [src])

  if (loadError) return <p className={styles.attachmentError} role="alert">{loadError}</p>
  if (!src) return <p className={styles.attachmentLoading} role="status">Loading image…</p>

  return <img className={styles.sharedImage} src={src} alt={attachment.name} loading="lazy" />
}

function Chat({ isAdmin = false }) {
  const { conversationId } = useParams()
  const fileInputRef = useRef(null)
  const [conversation, setConversation] = useState(null)
  const [draft, setDraft] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState('')

  const loadConversation = useCallback(async () => {
    const records = await apiRequestAll('/conversations')
    const record = records.find((item) => item.id === conversationId)
    if (!record) return null

    const messages = await apiRequestAll(`/conversations/${conversationId}/messages`)
    return {
      ...record,
      name: record.customer_name,
      email: record.customer_email,
      messages: messages.reverse().map((message) => ({
        ...message,
        sender: message.sender_id === record.customer_id ? 'user' : 'admin',
        text: message.body || '',
        attachment: message.media_id
          ? {
              id: message.media_id,
              url: message.media_url,
              kind: 'image',
              name: 'Shared image',
            }
          : null,
        sentAt: message.created_at,
      })),
    }
  }, [conversationId])

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const loadedConversation = await loadConversation()
        if (!active) return
        setConversation(loadedConversation)
        if (loadedConversation) {
          await apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH' })
        }
        if (active) setError('')
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load this conversation.')
      } finally {
        if (active) setIsLoading(false)
      }
    }

    refresh()
    const interval = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [conversationId, loadConversation])

  const refreshConversation = async () => {
    setIsLoading(true)
    setError('')
    try {
      setConversation(await loadConversation())
      await apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH' })
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this conversation.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleImageSelect = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError(`Images must be ${formatFileSize(MAX_IMAGE_SIZE_BYTES)} or smaller.`)
      return
    }

    setError('')
    setSelectedImage(file)
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    const body = draft.trim()
    if ((!body && !selectedImage) || !conversation || conversation.status !== 'open') return

    setIsSending(true)
    setError('')
    try {
      let mediaId
      if (selectedImage) {
        const reduceQuality = selectedImage.size > 2 * 1024 * 1024
        const upload = await apiRequest(`/media/messages${reduceQuality ? '?reduceQuality=true' : ''}`, {
          method: 'POST',
          headers: { 'Content-Type': selectedImage.type },
          body: selectedImage,
        })
        mediaId = upload.data.id
      }

      await apiRequest(`/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: body || undefined, mediaId }),
      })
      setDraft('')
      setSelectedImage(null)
      try {
        setConversation(await loadConversation())
        await apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH' })
      } catch (refreshError) {
        setError(`Message sent, but the conversation could not refresh: ${refreshError.message || 'try again.'}`)
      }
    } catch (requestError) {
      setError(requestError.message || 'Your message could not be sent.')
    } finally {
      setIsSending(false)
    }
  }

  const inboxPath = isAdmin ? '/admin/messages' : '/messages'
  const chatContent = isLoading ? (
    <section className={styles.inboxPanel} role="status">Loading conversation…</section>
  ) : !conversation ? (
    <section className={styles.inboxPanel}>
      {error && <p className={styles.formError} role="alert">{error}</p>}
      <div className={styles.emptyInbox}>
        <h2>Conversation not found</h2>
        <p>This message thread may have been removed.</p>
        <Link to={inboxPath}>Back to inbox</Link>
      </div>
    </section>
  ) : (
    <section className={styles.chatPanel} aria-label={`Conversation: ${conversation.subject}`}>
      <header className={styles.chatHeader}>
        <Link to={inboxPath} aria-label="Back to inbox">←</Link>
        <span className={styles.conversationAvatar} aria-hidden="true">
          {(isAdmin ? conversation.name : 'TB').slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h2>{isAdmin ? conversation.name : 'The Taste Bud Support'}</h2>
          <p>{isAdmin ? conversation.email : 'Support team'}</p>
        </div>
        <strong className={styles.chatSubject}>{conversation.subject}</strong>
      </header>

      {error && <p className={styles.formError} role="alert">{error}</p>}
      <div className={styles.messageThread} aria-live="polite">
        <p className={styles.threadNotice}>Messages are shown in this conversation.</p>
        {conversation.messages.map((message) => {
          const ownMessage = message.sender === (isAdmin ? 'admin' : 'user')
          return (
            <article
              className={`${styles.messageRow} ${ownMessage ? styles.ownMessage : ''}`}
              key={message.id}
            >
              <div className={styles.messageBubble}>
                <p className={styles.messageSender}>
                  {message.sender === 'admin' ? 'The Taste Bud Support' : conversation.name}
                </p>
                {message.text && <p className={styles.messageText}>{message.text}</p>}
                {message.attachment && <MessageAttachment attachment={message.attachment} />}
                <time dateTime={message.sentAt}>{formatSentAt(message.sentAt)}</time>
              </div>
            </article>
          )
        })}
      </div>

      {conversation.status !== 'open' ? (
        <p className={styles.threadNotice}>This conversation is closed and can no longer receive messages.</p>
      ) : (
        <form className={styles.replyForm} onSubmit={sendMessage}>
          {selectedImage && (
            <div className={styles.selectedAttachment}>
              <span>{selectedImage.name} · {formatFileSize(selectedImage.size)}</span>
              <button type="button" onClick={() => setSelectedImage(null)}>Remove image</button>
            </div>
          )}
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a message…"
            rows={3}
            maxLength={2000}
            aria-label="Message"
          />
          <div className={styles.replyActions}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageSelect}
              hidden
            />
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isSending}>
              Attach image
            </button>
            <span>Images only, up to 5 MB</span>
            <button type="button" onClick={refreshConversation} disabled={isSending}>Refresh</button>
            <button type="submit" disabled={isSending || (!draft.trim() && !selectedImage)}>
              {isSending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </section>
  )

  if (isAdmin) {
    return <main className={styles.adminMessagePage}>{chatContent}</main>
  }

  return (
    <>
    <ProfilePageShell
      active="messages"
      title="Conversation"
      description="Continue your conversation with our support team."
      mobileApp
    >
      {chatContent}
    </ProfilePageShell>
    <MobileQuickNav active="Chat" />
    </>
  )
}

export default Chat
