import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ProfilePageShell from '../Profile/ProfilePageShell.jsx'
import styles from './MessagePages.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'
import { MAX_IMAGE_SIZE_BYTES } from '../../utils/videoProcessing.js'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import { formatDateTime } from '../../utils/dateTime.js'

const MESSAGE_PAGE_SIZE = 30

function formatFileSize(size) {
  return size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`
}

function mapMessage(message, customerId, customerName) {
  return {
    ...message,
    sender: message.sender_id === customerId ? 'user' : 'admin',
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
    customerName,
  }
}

function mergeMessages(existing, incoming) {
  const messages = new Map()
  for (const message of [...existing, ...incoming]) messages.set(message.id, message)
  return [...messages.values()].sort((first, second) => (
    new Date(first.sentAt).getTime() - new Date(second.sentAt).getTime()
  ))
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
  const threadRef = useRef(null)
  const conversationRef = useRef(null)
  const activeConversationIdRef = useRef(conversationId)
  const initialScrollDoneRef = useRef(false)
  const pendingScrollToBottomRef = useRef(false)
  const loadingOlderRef = useRef(false)
  const [conversation, setConversation] = useState(null)
  const [draft, setDraft] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadedConversationId, setLoadedConversationId] = useState(null)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState('')
  const isLoadingCurrentConversation = isLoading || loadedConversationId !== conversationId

  const loadConversation = useCallback(async () => {
    const records = await apiRequestAll('/conversations')
    const record = records.find((item) => item.id === conversationId)
    if (!record) return null

    const messagePage = await apiRequest(
      `/conversations/${conversationId}/messages?limit=${MESSAGE_PAGE_SIZE}`,
    )
    return {
      ...record,
      name: record.customer_name,
      email: record.customer_email,
      status: messagePage.meta?.conversationStatus ?? record.status,
      messages: messagePage.data.map((message) => (
        mapMessage(message, record.customer_id, record.customer_name)
      )),
      hasMore: messagePage.meta?.hasMore ?? false,
    }
  }, [conversationId])

  const refreshConversation = useCallback(async (forceScrollToBottom = false) => {
    try {
      const current = conversationRef.current
      let loadedConversation
      if (current?.id === conversationId) {
        const messagePage = await apiRequest(
          `/conversations/${conversationId}/messages?limit=${MESSAGE_PAGE_SIZE}`,
        )
        loadedConversation = {
          ...current,
          status: messagePage.meta?.conversationStatus ?? current.status,
          messages: messagePage.data.map((message) => (
            mapMessage(message, current.customer_id, current.customer_name)
          )),
        }
      } else {
        loadedConversation = await loadConversation()
      }
      if (activeConversationIdRef.current !== conversationId) return false

      const messages = mergeMessages(
        current?.id === conversationId ? current.messages : [],
        loadedConversation?.messages ?? [],
      )
      const mergedConversation = loadedConversation
        ? {
            ...loadedConversation,
            messages,
            hasMore: current?.id === conversationId
              ? current.hasMore
              : loadedConversation.hasMore,
          }
        : null
      const hasNewMessages = messages.length > (current?.id === conversationId ? current.messages.length : 0)
      const thread = threadRef.current
      const isNearBottom = thread
        ? thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80
        : false
      if (forceScrollToBottom || !initialScrollDoneRef.current || (hasNewMessages && isNearBottom)) {
        pendingScrollToBottomRef.current = true
      }

      conversationRef.current = mergedConversation
      setConversation(mergedConversation)
      if (mergedConversation?.messages.length) {
        await apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH' })
      }
      setError('')
      return true
    } catch (requestError) {
      if (activeConversationIdRef.current === conversationId) {
        setError(requestError.message || 'Unable to load this conversation.')
      }
      return false
    }
  }, [conversationId, loadConversation])

  useEffect(() => {
    let active = true
    activeConversationIdRef.current = conversationId
    initialScrollDoneRef.current = false
    pendingScrollToBottomRef.current = true
    loadingOlderRef.current = false
    conversationRef.current = null

    const loadInitialConversation = async () => {
      try {
        const loadedConversation = await loadConversation()
        if (!active) return
        conversationRef.current = loadedConversation
        setConversation(loadedConversation)
        if (loadedConversation?.messages.length) {
          try {
            await apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH' })
          } catch (readError) {
            if (active) {
              setError(`Conversation loaded, but messages could not be marked as read: ${readError.message || 'try again.'}`)
            }
            return
          }
        }
        if (active) setError('')
      } catch (requestError) {
        if (active) {
          conversationRef.current = null
          setConversation(null)
          setError(requestError.message || 'Unable to load this conversation.')
        }
      } finally {
        if (active) {
          setLoadedConversationId(conversationId)
          setIsLoading(false)
        }
      }
    }

    loadInitialConversation()
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshConversation()
    }, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [conversationId, loadConversation, refreshConversation])

  useLayoutEffect(() => {
    conversationRef.current = conversation
    if (isLoadingCurrentConversation || conversation?.id !== conversationId || !threadRef.current) return
    if (!initialScrollDoneRef.current || pendingScrollToBottomRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight
      initialScrollDoneRef.current = true
      pendingScrollToBottomRef.current = false
    }
  }, [conversation, conversationId, isLoadingCurrentConversation])

  const loadOlderMessages = useCallback(async () => {
    const current = conversationRef.current
    if (
      !current
      || current.id !== conversationId
      || !current.hasMore
      || !current.messages.length
      || loadingOlderRef.current
    ) return

    const thread = threadRef.current
    if (!thread) return
    loadingOlderRef.current = true
    setIsLoadingOlder(true)
    const previousHeight = thread.scrollHeight
    const previousTop = thread.scrollTop
    try {
      const before = current.messages[0].id
      const response = await apiRequest(
        `/conversations/${conversationId}/messages?limit=${MESSAGE_PAGE_SIZE}&before=${encodeURIComponent(before)}`,
      )
      if (activeConversationIdRef.current !== conversationId) return
      const olderMessages = response.data.map((message) => (
        mapMessage(message, current.customer_id, current.customer_name)
      ))
      const latest = conversationRef.current
      if (!latest || latest.id !== conversationId) return
      const updatedConversation = {
        ...latest,
        messages: mergeMessages(olderMessages, latest.messages),
        hasMore: response.meta?.hasMore ?? false,
      }
      conversationRef.current = updatedConversation
      setConversation(updatedConversation)
      setError('')
      window.requestAnimationFrame(() => {
        if (activeConversationIdRef.current !== conversationId || !threadRef.current) return
        threadRef.current.scrollTop = previousTop + threadRef.current.scrollHeight - previousHeight
      })
    } catch (requestError) {
      if (activeConversationIdRef.current === conversationId) {
        setError(requestError.message || 'Unable to load older messages.')
      }
    } finally {
      loadingOlderRef.current = false
      if (activeConversationIdRef.current === conversationId) setIsLoadingOlder(false)
    }
  }, [conversationId])

  const handleThreadScroll = () => {
    if (
      initialScrollDoneRef.current
      && threadRef.current?.scrollTop <= 24
      && conversation?.hasMore
    ) {
      loadOlderMessages()
    }
  }

  useEffect(() => {
    const handleServiceWorkerMessage = (event) => {
      if (
        event.data?.type === 'conversation-updated'
        && event.data.conversationId === conversationId
      ) {
        refreshConversation()
      }
    }
    navigator.serviceWorker?.addEventListener('message', handleServiceWorkerMessage)
    return () => {
      navigator.serviceWorker?.removeEventListener('message', handleServiceWorkerMessage)
    }
  }, [conversationId, refreshConversation])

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
      const refreshed = await refreshConversation(true)
      if (!refreshed) {
        setError((currentError) => (
          `Message sent, but the conversation could not refresh: ${currentError || 'please refresh and try again.'}`
        ))
      }
    } catch (requestError) {
      setError(requestError.message || 'Your message could not be sent.')
    } finally {
      setIsSending(false)
    }
  }

  const inboxPath = isAdmin ? '/admin/messages' : '/messages'
  const chatContent = isLoadingCurrentConversation ? (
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
          <h2>{isAdmin ? conversation.name : 'TheTasteBud Support'}</h2>
          <p>{isAdmin ? conversation.email : 'Support team'}</p>
        </div>
        <strong className={styles.chatSubject}>{conversation.subject}</strong>
      </header>

      {error && <p className={styles.formError} role="alert">{error}</p>}
      <div
        className={styles.messageThread}
        ref={threadRef}
        onScroll={handleThreadScroll}
        aria-live="polite"
      >
        {conversation.hasMore && (
          <p className={styles.threadNotice} role="status">
            {isLoadingOlder ? 'Loading older messages…' : 'Scroll up to load older messages'}
          </p>
        )}
        <p className={styles.threadNotice} role="status">
          {conversation.messages.length ? 'Messages are shown in this conversation.' : 'No messages yet'}
        </p>
        {conversation.messages.map((message) => {
          const ownMessage = message.sender === (isAdmin ? 'admin' : 'user')
          return (
            <article
              className={`${styles.messageRow} ${ownMessage ? styles.ownMessage : ''}`}
              key={message.id}
            >
              <div className={styles.messageBubble}>
                <p className={styles.messageSender}>
                  {message.sender === 'admin' ? 'TheTasteBud Support' : conversation.name}
                </p>
                {message.text && <p className={styles.messageText}>{message.text}</p>}
                {message.attachment && <MessageAttachment attachment={message.attachment} />}
                <time dateTime={message.sentAt}>{formatDateTime(message.sentAt)}</time>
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
            <button type="button" onClick={() => refreshConversation()} disabled={isSending}>Refresh</button>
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
      chatMode
      className={styles.customerChatShell}
    >
      {chatContent}
    </ProfilePageShell>
    <MobileQuickNav active="Chat" />
    </>
  )
}

export default Chat
