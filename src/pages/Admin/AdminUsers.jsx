import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './AdminUsers.module.css'
import { apiRequest, apiRequestAll } from '../../utils/api'
import { formatDateTime } from '../../utils/dateTime.js'

const pageSize = 6

function UserIcon({ name }) {
  const paths = {
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.5V20" /></>,
    active: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 10-4.5M16 18l2 2 4-5" /></>,
    blocked: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 10-4.5M17 16l5 5m0-5-5 5" /></>,
    crown: <path d="m3 7 5 4 4-7 4 7 5-4-2 13H5L3 7Z" />,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    filter: <path d="M3 5h18l-7 8v5l-4 2v-7z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    edit: <><path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m5 12 4 4L19 6" />,
    previous: <path d="m15 18-6-6 6-6" />,
    next: <path d="m9 18 6-6-6-6" />,
    chevron: <path d="m8 10 4 4 4-4" />,
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function UserAvatar({ user }) {
  if (user.avatar) {
    return <img className={styles.avatar} src={user.avatar} alt="" />
  }

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return <span className={styles.avatarFallback} role="img" aria-label={`${user.name} avatar`}>{initials}</span>
}

function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyUserId, setBusyUserId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Users')
  const [dateFilter, setDateFilter] = useState('All Time')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState(() => new Set())

  const fetchUsers = useCallback(async () => {
    const records = await apiRequestAll('/admin/users')
    return records.map((record) => ({
        id: record.id,
        name: record.full_name,
        phone: record.phone || '—',
        email: record.email,
        createdAt: record.created_at,
        joinDate: formatDateTime(record.created_at, { includeTime: false }),
        joinYear: new Date(record.created_at).getFullYear().toString(),
        totalOrders: Number(record.order_count || 0),
        isActive: Number(record.is_active) === 1,
        status: Number(record.is_active) === 1 ? 'Active' : 'Inactive',
        roles: String(record.roles || '').split(',').filter(Boolean),
        avatar: null,
      }))
  }, [])

  useEffect(() => {
    let active = true
    fetchUsers()
      .then((records) => {
        if (!active) return
        setUsers(records)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load current users.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchUsers])

  const refreshUsers = async () => {
    setLoading(true)
    setError('')
    try {
      setUsers(await fetchUsers())
    } catch (requestError) {
      setError(requestError.message || 'Unable to load current users.')
    } finally {
      setLoading(false)
    }
  }

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return users.filter((user) => {
      const matchesSearch = !query ||
        [user.name, user.email, user.phone, user.id, ...user.roles].some((value) =>
          value.toLowerCase().includes(query),
        )
      const matchesStatus = statusFilter === 'All Users' ||
        (statusFilter === 'Active' && user.isActive) ||
        (statusFilter === 'Inactive' && !user.isActive) ||
        (statusFilter === 'Admin' && user.roles.some((role) => role === 'admin' || role === 'super_admin'))
      const matchesDate = dateFilter === 'All Time' || user.joinYear === dateFilter
      return matchesSearch && matchesStatus && matchesDate
    })
  }, [users, search, statusFilter, dateFilter])

  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const hasFilters = Boolean(search.trim()) || statusFilter !== 'All Users' || dateFilter !== 'All Time'
  const allVisibleSelected = visibleUsers.length > 0 &&
    visibleUsers.every((user) => selectedIds.has(user.id))
  const pageWindowStart = Math.floor((currentPage - 1) / 5) * 5 + 1
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount - pageWindowStart + 1) },
    (_, index) => pageWindowStart + index,
  )

  const toggleUser = (userId) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
  }

  const toggleVisibleUsers = () => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) visibleUsers.forEach((user) => next.delete(user.id))
      else visibleUsers.forEach((user) => next.add(user.id))
      return next
    })
  }

  const setFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const updateActiveStatus = async (user) => {
    setBusyUserId(user.id)
    setError('')
    try {
      await apiRequest(`/admin/users/${user.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !user.isActive }),
      })
      await refreshUsers()
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this user.')
    } finally {
      setBusyUserId(null)
    }
  }

  const activeCount = users.filter((user) => user.isActive).length
  const inactiveCount = users.length - activeCount
  const adminCount = users.filter((user) => user.roles.some((role) => role === 'admin' || role === 'super_admin')).length
  const statsCards = [
    { label: 'Total Users', value: users.length, icon: 'users', color: 'peach' },
    { label: 'Active Users', value: activeCount, icon: 'active', color: 'green' },
    { label: 'Inactive Users', value: inactiveCount, icon: 'blocked', color: 'yellow' },
    { label: 'Admin Users', value: adminCount, icon: 'crown', color: 'purple' },
  ]

  return (
    <main className={styles.usersPage}>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading current production users…</p>}
      <section className={styles.userMetrics} aria-label="User summary">
        {statsCards.map(({ label, value, icon, color }) => (
          <article className={styles.userMetric} key={label}>
            <span className={`${styles.metricIcon} ${styles[color]}`}><UserIcon name={icon} /></span>
            <strong>{value.toLocaleString('en-NG')}</strong>
            <span>{label}</span>
            <UserIcon name={icon} />
          </article>
        ))}
      </section>

      <section className={styles.userManagement} aria-label="Manage users">
        <div className={styles.toolbar}>
          <label className={styles.searchBox}>
            <UserIcon name="search" />
            <span className={styles.srOnly}>Search users</span>
            <input
              type="search"
              placeholder="Search by name, email or phone..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </label>

          <label className={styles.selectWrap}>
            <UserIcon name="filter" />
            <span className={styles.srOnly}>Filter users by status</span>
            <select value={statusFilter} onChange={setFilter(setStatusFilter)}>
              <option>All Users</option>
              <option>Active</option>
              <option>Inactive</option>
              <option>Admin</option>
            </select>
            <UserIcon name="chevron" />
          </label>

          <label className={styles.selectWrap}>
            <UserIcon name="calendar" />
            <span className={styles.srOnly}>Filter users by join year</span>
            <select value={dateFilter} onChange={setFilter(setDateFilter)}>
              <option>All Time</option>
              {[...new Set(users.map((user) => user.joinYear))].sort((a, b) => b.localeCompare(a)).map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
            <UserIcon name="chevron" />
          </label>

          <button className={styles.addButton} type="button" onClick={refreshUsers} disabled={loading}>
            <UserIcon name="users" /> Refresh Users
          </button>
        </div>

        <div className={styles.userTableWrap}>
          <table className={styles.userTable}>
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Select all visible users"
                    checked={allVisibleSelected}
                    onChange={toggleVisibleUsers}
                  />
                </th>
                <th scope="col">User</th>
                <th scope="col">Phone</th>
                <th scope="col">Email</th>
                <th scope="col">Join Date</th>
                <th scope="col">Total Orders</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.id} className={selectedIds.has(user.id) ? styles.selectedRow : ''}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${user.name}`}
                      checked={selectedIds.has(user.id)}
                      onChange={() => toggleUser(user.id)}
                    />
                  </td>
                  <td>
                    <div className={styles.userCell}>
                      <Link
                        className={styles.avatarLink}
                        to={`/admin/users/${user.id}`}
                        state={{ user }}
                        aria-label={`View ${user.name}'s profile`}
                      >
                        <UserAvatar user={user} />
                      </Link>
                      <span><strong>{user.name}</strong><small>#{user.id}</small></span>
                    </div>
                  </td>
                  <td>{user.phone}</td>
                  <td>{user.email}</td>
                  <td>{user.joinDate}</td>
                  <td className={styles.orderCount}>{user.totalOrders}</td>
                  <td>
                    <span className={`${styles.statusBadge} ${styles[`status${user.status}`]}`}>
                      <span aria-hidden="true" />
                      {user.status}
                    </span>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Link to={`/admin/users/${user.id}`} state={{ user }} aria-label={`View ${user.name}`}>
                        <UserIcon name="eye" />
                      </Link>
                      <button
                        type="button"
                        aria-label={`${user.isActive ? 'Deactivate' : 'Activate'} ${user.name}`}
                        disabled={busyUserId === user.id}
                        onClick={() => updateActiveStatus(user)}
                      >
                        <UserIcon name={user.isActive ? 'close' : 'check'} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleUsers.length === 0 && (
                <tr>
                  <td className={styles.emptyResult} colSpan="8">No users match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>

          <footer className={styles.tableFooter}>
            <span>
              {filteredUsers.length === 0
                ? 'Showing 0 users'
                : `Showing ${(currentPage - 1) * pageSize + 1} – ${Math.min(currentPage * pageSize, filteredUsers.length)} of ${hasFilters ? `${filteredUsers.length} matching` : users.length.toLocaleString('en-NG')} users`}
            </span>
            <nav className={styles.pagination} aria-label="User list pages">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <UserIcon name="previous" />
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  className={pageNumber === currentPage ? styles.currentPage : ''}
                  type="button"
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                  key={pageNumber}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                <UserIcon name="next" />
              </button>
            </nav>
          </footer>
        </div>
      </section>

    </main>
  )
}

export default AdminUsers
