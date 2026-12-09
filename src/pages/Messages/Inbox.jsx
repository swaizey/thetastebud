import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProfilePageShell from '../Profile/ProfilePageShell.jsx'
import styles from './MessagePages.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'
import logo from '../../assets/logo.png'
import MobileQuickNav from '../../components/MobileQuickNav.jsx'
import { formatDateTime } from '../../utils/dateTime.js'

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
  const navigate = useNavigate()
  const [conversations, setConversations] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creatingChat, setCreatingChat] = useState(false)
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
  const normalizedSearch = searchTerm.trim().toLowerCase()
  const visibleConversations = sortedConversations.filter((conversation) =>
    `${conversation.subject} ${conversation.name} ${conversation.email} ${conversation.lastMessage}`
      .toLowerCase()
      .includes(normalizedSearch),
  )

  const startChat = async () => {
    setCreatingChat(true)
    setError('')
    try {
      const response = await apiRequest('/conversations', {
        method: 'POST',
        body: JSON.stringify({ subject: 'Customer support' }),
      })
      if (!response.data?.id) throw new Error('A support chat could not be opened.')
      navigate(`/messages/${response.data.id}`)
    } catch (requestError) {
      setError(requestError.message || 'A support chat could not be opened.')
    } finally {
      setCreatingChat(false)
    }
  }

  const inboxContent = (
    <section className={`${styles.inboxPanel} ${isAdmin ? '' : styles.customerInboxPanel}`} aria-labelledby="inbox-title">
      {!isAdmin && (
        <>
          <header className={styles.mobileInboxHeading}>
            <div>
              <h1>Chat</h1>
              <p>Get help, ask questions<br className={styles.mobileHeadingBreak} /> or connect with us</p>
            </div>
            <Link className={styles.needHelp} to="/contact">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 13v-2a8 8 0 0 1 16 0v2" />
                <path d="M4 12H3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v-7H4Zm16 0h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2v-7h1ZM18 19a6 6 0 0 1-6 3h-1" />
              </svg>
              <span>Need Help?</span>
            </Link>
          </header>
          <label className={styles.chatSearch}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="7.2" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              aria-label="Search chats"
              placeholder="Search chats..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
        </>
      )}
      <header className={styles.panelHeading}>
        <div>
          <p>{isAdmin ? 'Customer support' : 'Your conversations'}</p>
          <h2 id="inbox-title">{isAdmin ? 'Message Inbox' : 'Inbox'}</h2>
        </div>
        <span>{visibleConversations.length} {visibleConversations.length === 1 ? 'conversation' : 'conversations'}</span>
      </header>

      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading conversations…</p>}
      {!loading && visibleConversations.length > 0 ? (
        <div className={styles.conversationList}>
          {visibleConversations.map((conversation) => {
            const to = isAdmin
              ? `/admin/messages/${conversation.id}`
              : `/messages/${conversation.id}`

            return (
              <Link className={styles.conversationItem} key={conversation.id} to={to}>
                <span className={styles.conversationAvatar} aria-hidden="true">
                  {isAdmin
                    ? conversation.name.slice(0, 1).toUpperCase()
                    : <img src={logo} alt="" />}
                </span>
                <span className={styles.conversationCopy}>
                  <span className={styles.conversationTopline}>
                    <strong>{conversation.subject}</strong>
                    <time dateTime={conversation.updatedAt}>
                      {formatDateTime(conversation.updatedAt)}
                    </time>
                  </span>
                  {isAdmin ? (
                    <span className={styles.conversationIdentity}>
                      <span>{conversation.name}</span>
                      <span>{conversation.email}</span>
                    </span>
                  ) : (
                    <span className={styles.conversationSubline}>The Taste Bud Support</span>
                  )}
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
          <h3>{normalizedSearch ? 'No matching chats' : 'No messages yet'}</h3>
          <p>{normalizedSearch
            ? 'Try another search.'
            : isAdmin
              ? 'Customer enquiries will appear here when they contact you.'
              : 'Send us a message and your conversation will appear here.'}</p>
          {!isAdmin && (
            <button type="button" onClick={startChat} disabled={creatingChat}>
              {creatingChat ? 'Opening chat…' : 'Start a chat'}
            </button>
          )}
        </div>
      )}
      {!loading && <button className={styles.refreshButton} type="button" onClick={() => refreshConversations()}>
        Refresh conversations
      </button>}
    </section>
  )

  if (isAdmin) {
    return <main className={styles.adminMessagePage}>{inboxContent}</main>
  }

  return (
    <>
      <ProfilePageShell
        active="messages"
        title="Inbox"
        description="Continue your conversations with our support team."
        mobileApp
      >
        {inboxContent}
      </ProfilePageShell>
      <button
        className={styles.composeButton}
        type="button"
        aria-label="Start a new support conversation"
        onClick={startChat}
        disabled={creatingChat}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10" />
          <path d="m14 5 5 5M11 13l8-8 3 3-8 8-4 1z" />
        </svg>
      </button>
      <MobileQuickNav active="Chat" />
    </>
  )
}

export default Inbox
