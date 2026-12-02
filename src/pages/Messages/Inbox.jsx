import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ProfilePageShell from '../Profile/ProfilePageShell.jsx'
import styles from './MessagePages.module.css'
import { apiRequestAll } from '../../utils/api'

function formatUpdatedAt(date) {
  return new Date(date).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function mapConversation(record) {
  return {
    ...record,
    name: record.customer_name,
    email: record.customer_email,
    updatedAt: record.last_message_at || record.updated_at,
    lastMessage: record.last_message_body || (record.last_message_media_id ? 'Photo' : ''),
  }
}

function Inbox({ isAdmin = false }) {
  const [conversations, setConversations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const isMounted = useRef(true)

  const refreshConversations = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const records = await apiRequestAll('/conversations')
      if (!isMounted.current) return
      setConversations(records.map(mapConversation))
      setError('')
    } catch (requestError) {
      if (isMounted.current) setError(requestError.message || 'Unable to load conversations.')
    } finally {
      if (isMounted.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    isMounted.current = true
    Promise.resolve().then(() => refreshConversations(false))
    const interval = window.setInterval(() => refreshConversations(false), 30000)
    return () => {
      isMounted.current = false
      window.clearInterval(interval)
    }
  }, [refreshConversations])

  const sortedConversations = [...conversations].sort(
    (first, second) => new Date(second.updatedAt) - new Date(first.updatedAt),
  )

  const inboxContent = (
    <section className={styles.inboxPanel} aria-labelledby="inbox-title">
      <header className={styles.panelHeading}>
        <div>
          <p>{isAdmin ? 'Customer support' : 'Your conversations'}</p>
          <h2 id="inbox-title">{isAdmin ? 'Message Inbox' : 'Inbox'}</h2>
        </div>
        <span>{sortedConversations.length} {sortedConversations.length === 1 ? 'conversation' : 'conversations'}</span>
      </header>

      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading conversations…</p>}
      {!loading && sortedConversations.length > 0 ? (
        <div className={styles.conversationList}>
          {sortedConversations.map((conversation) => {
            const to = isAdmin
              ? `/admin/messages/${conversation.id}`
              : `/messages/${conversation.id}`

            return (
              <Link className={styles.conversationItem} key={conversation.id} to={to}>
                <span className={styles.conversationAvatar} aria-hidden="true">
                  {(isAdmin ? conversation.name : 'TB').slice(0, 1).toUpperCase()}
                </span>
                <span className={styles.conversationCopy}>
                  <span className={styles.conversationTopline}>
                    <strong>{conversation.subject}</strong>
                    <time dateTime={conversation.updatedAt}>{formatUpdatedAt(conversation.updatedAt)}</time>
                  </span>
                  <span className={styles.conversationSubline}>
                    {isAdmin ? `${conversation.name} · ${conversation.email}` : 'The Taste Bud Support'}
                  </span>
                  <span className={styles.conversationPreview}>
                    {conversation.lastMessage}
                  </span>
                </span>
                {Number(conversation.unread_count) > 0 && (
                  <span className={styles.unreadCount} aria-label={`${conversation.unread_count} unread messages`}>
                    {conversation.unread_count}
                  </span>
                )}
                <span className={styles.conversationArrow} aria-hidden="true">→</span>
              </Link>
            )
          })}
        </div>
      ) : !loading && (
        <div className={styles.emptyInbox}>
          <span className={styles.emptyInboxIcon} aria-hidden="true">✉</span>
          <h3>No messages yet</h3>
          <p>{isAdmin ? 'Customer enquiries will appear here when they contact you.' : 'Send us a message and your conversation will appear here.'}</p>
          {!isAdmin && <Link to="/contact">Contact us</Link>}
        </div>
      )}
      {!loading && <button type="button" onClick={refreshConversations}>Refresh conversations</button>}
    </section>
  )

  if (isAdmin) {
    return <main className={styles.adminMessagePage}>{inboxContent}</main>
  }

  return (
    <ProfilePageShell
      active="messages"
      title="Inbox"
      description="Continue your conversations with our support team."
    >
      {inboxContent}
    </ProfilePageShell>
  )
}

export default Inbox
