import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getDept, getUserInitials, getUserOffice } from '../data/departments.js'
import { Logo } from '../components/ui.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { OFFICE_NOTIFICATIONS } from '../data/officeData.js'
import { DEPARTMENT_VERIFICATIONS, DEPARTMENT_TRANSFERS } from '../data/officeWorkflowData.js'
import { SUPERADMIN_DATA } from '../data/superadminData.js'
import { changeLanguage } from '../utils/translator.js'
import {
  fetchNotifications,
  formatNotifTime,
  markAllNotificationsRead,
} from '../api/notifications.js'
import { fetchTickets, fetchTransfers } from '../api/tickets.js'
import { fetchAdminOverview } from '../api/admin.js'
import { useSocketEvent } from '../context/SocketContext.jsx'

function SidebarIcon({ path }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className: 'shrink-0 opacity-85',
    'aria-hidden': true,
  }

  switch (path) {
    case '/office/dashboard':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      )
    case '/office/tickets':
      return (
        <svg {...common}>
          <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      )
    case '/office/map':
      return (
        <svg {...common}>
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
      )
    case '/office/verification':
      return (
        <svg {...common}>
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
    case '/office/crews':
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case '/office/transfers':
      return (
        <svg {...common}>
          <polyline points="17 1 21 5 17 9" />
          <path d="M3 11V9a4 4 0 0 1 4-4h14" />
          <polyline points="7 23 3 19 7 15" />
          <path d="M21 13v2a4 4 0 0 1-4 4H3" />
        </svg>
      )
    case '/office/reports':
      return (
        <svg {...common}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      )
    case '/office/settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )
    case '/admin/overview':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      )
    case '/admin/offices':
      return (
        <svg {...common}>
          <path d="M3 21h18" />
          <path d="M5 21V7l7-4 7 4v14" />
          <path d="M9 9h1" />
          <path d="M14 9h1" />
          <path d="M9 13h1" />
          <path d="M14 13h1" />
          <path d="M10 21v-4h4v4" />
        </svg>
      )
    case '/admin/map':
      return (
        <svg {...common}>
          <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
          <line x1="8" y1="2" x2="8" y2="18" />
          <line x1="16" y1="6" x2="16" y2="22" />
        </svg>
      )
    case '/admin/escalations':
      return (
        <svg {...common}>
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      )
    case '/admin/users':
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case '/admin/ai':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <line x1="9" y1="1" x2="9" y2="4" />
          <line x1="15" y1="1" x2="15" y2="4" />
          <line x1="9" y1="20" x2="9" y2="23" />
          <line x1="15" y1="20" x2="15" y2="23" />
          <line x1="20" y1="9" x2="23" y2="9" />
          <line x1="20" y1="14" x2="23" y2="14" />
          <line x1="1" y1="9" x2="4" y2="9" />
          <line x1="1" y1="14" x2="4" y2="14" />
        </svg>
      )
    case '/admin/logs':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      )
    case '/admin/broadcasts':
      return (
        <svg {...common}>
          <path d="M3 11l18-5v12L3 14v-3z" />
          <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
        </svg>
      )
    case '/admin/reports':
      return (
        <svg {...common}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      )
    case '/admin/system':
      return (
        <svg {...common}>
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
      )
    default:
      return null
  }
}

export default function SidebarLayout({ links, dark = false, title }) {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const location = useLocation()

  const isOffice = user?.role === 'office'
  const currentDeptId = user?.dept || 'RDA'
  const currentDept = getDept(currentDeptId)
  const activeOfficeName = getUserOffice(user)
  const officeAdminName = user?.name || currentDept.adminName || 'Office Admin'
  const officeAdminInitials = getUserInitials(user?.name, currentDept.adminInitials || 'OA')

  const [lang, setLang] = useState(() => localStorage.getItem('cityfix_lang') || 'en')
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [isLiveNotifs, setIsLiveNotifs] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const loadNotifications = () => {
    fetchNotifications()
      .then((data) => {
        const mapped = (Array.isArray(data?.items) ? data.items : []).map((n) => ({
          id: n.id,
          ticketId: n.ticket_id,
          text: n.title,
          body: n.body || '',
          unread: !n.read,
          time: formatNotifTime(n.created_at),
          to: n.ticket_id
            ? dark
              ? '/admin/escalations'
              : `/office/tickets/${n.ticket_id}`
            : dark
              ? '/admin/broadcasts'
              : '/office/tickets',
        }))
        setNotifications(mapped)
        setIsLiveNotifs(true)
      })
      .catch(() => {
        setNotifications((prev) => (prev.length ? prev : OFFICE_NOTIFICATIONS))
        setIsLiveNotifs(false)
      })
  }

  useEffect(() => {
    loadNotifications()
    const id = setInterval(loadNotifications, 30000)
    return () => clearInterval(id)
  }, [user?.id, dark])

  // WS-1: live push notification into Office & Super Admin bell
  useSocketEvent('notification', (n) => {
    if (!n) return
    const item = {
      id: n.id ?? `ws-${Date.now()}`,
      ticketId: n.ticket_id,
      text: n.title || 'New alert',
      body: n.body || '',
      unread: !n.read,
      time: formatNotifTime(n.created_at || new Date().toISOString()),
      to: n.ticket_id
        ? dark
          ? '/admin/escalations'
          : `/office/tickets/${n.ticket_id}`
        : dark
          ? '/admin/broadcasts'
          : '/office/tickets',
    }
    setNotifications((prev) => {
      if (prev.some((p) => p.id === item.id)) return prev
      return [item, ...prev]
    })
    setIsLiveNotifs(true)
  })

  const fallbackVerifCount = (
    DEPARTMENT_VERIFICATIONS[currentDeptId] || DEPARTMENT_VERIFICATIONS.RDA
  ).filter((i) => i.status === 'Awaiting verification').length
  const fallbackTransferCount = (
    DEPARTMENT_TRANSFERS[currentDeptId] || DEPARTMENT_TRANSFERS.RDA
  ).filter((t) => t.status === 'Pending approval').length

  const [badgeCounts, setBadgeCounts] = useState({
    verification: fallbackVerifCount,
    transfers: fallbackTransferCount,
    escalations: SUPERADMIN_DATA.kpis.slaBreaches,
  })

  const loadBadgeCounts = useCallback(() => {
    if (dark) {
      fetchAdminOverview()
        .then((res) => {
          setBadgeCounts((prev) => ({
            ...prev,
            escalations: Number(res?.sla_breached ?? 0),
          }))
        })
        .catch(() => {})
      return
    }
    Promise.all([
      fetchTickets({ tab: 'verification' }).catch(() => null),
      fetchTransfers().catch(() => null),
    ]).then(([verifRows, transferRows]) => {
      setBadgeCounts((prev) => ({
        ...prev,
        ...(Array.isArray(verifRows) ? { verification: verifRows.length } : {}),
        ...(Array.isArray(transferRows)
          ? {
              transfers: transferRows.filter(
                (t) => t.status === 'Pending approval' && t.to_dept === currentDeptId
              ).length,
            }
          : {}),
      }))
    })
  }, [dark, currentDeptId])

  useEffect(() => {
    loadBadgeCounts()
  }, [loadBadgeCounts, location.pathname])

  useSocketEvent('ticket:updated', loadBadgeCounts)
  useSocketEvent('ticket:escalated', loadBadgeCounts)

  const getBadgeCount = (path) => {
    if (path === '/office/verification' && badgeCounts.verification > 0) return badgeCounts.verification
    if (path === '/office/transfers' && badgeCounts.transfers > 0) return badgeCounts.transfers
    if (path === '/admin/escalations' && badgeCounts.escalations > 0) return badgeCounts.escalations
    return 0
  }

  const handleLanguageChange = (newLang) => {
    setLang(newLang)
    changeLanguage(newLang)
  }

  const notifRef = useRef(null)
  const profileRef = useRef(null)

  const unreadNotifCount = notifications.filter((n) => n.unread).length

  // Close menus when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const markAllNotifsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
    if (isLiveNotifs) {
      await markAllNotificationsRead().catch(() => {})
    }
  }

  const handleOpenNotif = (notif) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
    )
    setNotifOpen(false)
    nav(notif.to || '/office/tickets')
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    const target = dark ? '/admin/users' : '/office/tickets'
    nav(`${target}?q=${encodeURIComponent(searchQuery.trim())}`)
  }

  // If super admin (dark mode sidebar matching mockup)
  if (dark) {
    return (
      <div className="min-h-screen flex bg-[#f8fafc] text-slate-900 antialiased font-sans">
        {/* Mobile Sidebar Backdrop */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        {/* Left Dark Sidebar (sticky viewport height so footer stays visible & links fill height) */}
        <aside
          className={`fixed inset-y-0 left-0 md:sticky md:top-0 md:h-screen w-60 bg-[#0f172a] text-slate-100 p-5 flex flex-col justify-between gap-4 shrink-0 z-50 md:z-20 border-r border-slate-800 transform transition-transform duration-200 ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
        >
          <div className="flex flex-col gap-4 flex-1 min-h-0">
            <div>
              <Link
                to="/admin/overview"
                onClick={() => setMobileNavOpen(false)}
                className="block text-white"
              >
                <Logo dark />
              </Link>
              <div className="text-[11px] mt-1 ml-[46px] text-slate-400 font-medium">
                {title || 'Super admin'}
              </div>
            </div>
            <nav className="flex flex-col justify-evenly flex-1 min-h-0 gap-1 overflow-y-auto pr-0.5">
              {links.map((l) => {
                const badge = getBadgeCount(l.to)
                return (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `px-3.5 py-2 flex items-center gap-2.5 rounded-xl text-sm transition-colors ${
                        isActive
                          ? 'bg-[#0f766e] text-white font-semibold shadow-xs'
                          : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={isActive ? 'text-white' : 'text-slate-400'}>
                          <SidebarIcon path={l.to} />
                        </span>
                        <span className="flex-1 truncate">{l.label}</span>
                        {badge > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-red-500/20 text-red-300 border border-red-500/30'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <div className="rounded-xl bg-white/5 border border-slate-800 p-3">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Role
              </div>
              <div className="text-xs font-bold text-slate-100 mt-0.5">
                Western Province Admin
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                logout()
                nav('/login')
              }}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-700 hover:bg-red-500/10 hover:border-red-500/40 hover:text-red-300 text-slate-300 text-xs font-semibold transition-colors"
            >
              Log out
            </button>
          </div>
        </aside>

        {/* Main Content Area + Top Header */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Navbar */}
          <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 sm:gap-4 sticky top-0 z-30 shadow-2xs">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              {/* Search Input matching mockup */}
              <form onSubmit={handleSearchSubmit} className="flex-1 max-w-xs sm:max-w-md">
                <div className="relative">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search offices, users, tickets"
                    className="w-full bg-slate-50/90 border border-slate-200/90 rounded-xl pl-9 pr-4 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#0f766e]/12 focus:border-[#0f766e] focus:bg-white transition-all shadow-2xs"
                  />
                </div>
              </form>
            </div>

            {/* Right Controls: Theme Toggle + Notifications + User Profile (Super admin) */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <ThemeToggle />

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen
                    setNotifOpen(next)
                    if (next) loadNotifications()
                  }}
                  aria-label="Admin notifications"
                  className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 relative transition-colors shadow-2xs"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {unreadNotifCount > 0 && (
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white absolute top-1 right-1" />
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-3 z-40">
                    <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        Alerts {unreadNotifCount > 0 ? `(${unreadNotifCount})` : ''}
                      </span>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotifsRead}
                          className="text-xs font-semibold text-[#0f766e] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500">
                          No alerts yet.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleOpenNotif(n)}
                            className={`w-full text-left px-4 py-2.5 text-xs hover:bg-slate-50 transition-colors ${
                              n.unread ? 'bg-teal-50/40' : ''
                            }`}
                          >
                            <p className="font-semibold text-slate-800 leading-snug">{n.text}</p>
                            {n.body && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>}
                            <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#7c3aed] text-white font-bold text-xs flex items-center justify-center shadow-2xs">
                  SA
                </div>
                <div className="text-left hidden sm:block leading-tight">
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    System admin
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Super admin
                  </div>
                </div>
              </button>

              {/* Profile Menu Dropdown */}
              {profileMenuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-40 animate-in fade-in zoom-in-95">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <div className="text-xs font-bold text-slate-900">System admin</div>
                    <div className="text-[11px] text-slate-400">Western Province Admin</div>
                  </div>
                  <Link
                    to="/"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    Public dashboard
                  </Link>
                  <Link
                    to="/office/dashboard"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    Office admin view
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      nav('/login')
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-red-600 hover:bg-red-50 font-semibold border-t border-slate-100 mt-1"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
            </div>
          </header>

          {/* Main Body */}
          <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-[1600px] w-full bg-[#f8fafc]">
            <Outlet />
          </main>
        </div>
      </div>
    )
  }

  // Office Admin Layout matching mockup 1:1 with responsive drawer & icons
  return (
    <div className="min-h-screen flex bg-[#f8fafc] text-slate-900 antialiased font-sans">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (sticky to viewport height so links fill nicely & footer stays visible) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-white border-r border-slate-200/80 p-5 flex flex-col justify-between gap-4 shrink-0 transition-transform duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 md:z-20 ${
          mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0 gap-5">
          {/* Brand Logo */}
          <div className="flex items-center justify-between shrink-0">
            <Link to="/office/dashboard" className="block" onClick={() => setMobileNavOpen(false)}>
              <Logo />
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Sidebar Nav Links spaced evenly down the sidebar */}
          <nav className="flex-1 flex flex-col justify-evenly gap-1 overflow-y-auto py-1">
            {links.map((l) => {
              const badge = getBadgeCount(l.to)
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `px-3.5 py-2.5 flex items-center justify-between gap-2.5 rounded-xl text-sm transition-colors ${
                      isActive
                        ? 'bg-[#ccfbf1] text-[#115e59] font-semibold'
                        : 'text-slate-700 hover:bg-slate-100/80 font-medium'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <SidebarIcon path={l.to} />
                    <span className="truncate">{l.label}</span>
                  </span>
                  {badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0f766e] text-white shrink-0">
                      {badge}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </nav>
        </div>

        {/* Bottom Department Footer + Mobile Language + Quick Log out */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5 shrink-0">
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Active office
            </div>
            <div className="text-xs font-bold text-slate-800 mt-0.5 truncate">
              {activeOfficeName}
            </div>
          </div>
          <div className="flex sm:hidden items-center justify-between gap-1 rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-semibold">
            {[
              { id: 'en', label: 'EN' },
              { id: 'si', label: 'සිං' },
              { id: 'ta', label: 'தமி' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLanguageChange(item.id)}
                className={`flex-1 py-1 rounded-lg transition-colors ${
                  lang === item.id
                    ? 'bg-[#0f766e] text-white font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              logout()
              nav('/login')
            }}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Area + Top Header */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navbar */}
        <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="md:hidden w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            {/* Left: Assigned Department Badge (locked to user's department) */}
            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-200 bg-white text-slate-800 shadow-2xs min-w-0">
              <span className="px-2 py-0.5 rounded-full bg-[#0f766e] text-white text-[10px] font-bold tracking-wide shrink-0">
                {currentDept.id}
              </span>
              <span className="hidden sm:inline text-xs sm:text-sm font-semibold tracking-tight truncate max-w-[180px] lg:max-w-none">
                {activeOfficeName}
              </span>
            </div>
          </div>

          {/* Center: Search Box */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex-1 max-w-xs sm:max-w-md hidden md:block"
          >
            <div className="relative">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tickets, locations, crews"
                className="w-full bg-slate-50/90 border border-slate-200/90 rounded-xl pl-9 pr-4 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#0f766e]/12 focus:border-[#0f766e] focus:bg-white transition-all"
              />
            </div>
          </form>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeToggle />

            {/* Language Switcher (shown inline on sm+, in sidebar drawer on mobile) */}
            <div className="hidden sm:flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-0.5 rounded-md transition-colors ${
                  lang === 'en'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="English"
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('si')}
                className={`px-2 py-0.5 rounded-md transition-colors ${
                  lang === 'si'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="සිංහල"
              >
                සිං
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-2 py-0.5 rounded-md transition-colors ${
                  lang === 'ta'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="தமிழ்"
              >
                தமி
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next) loadNotifications()
                }}
                aria-label="Office notifications"
                className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 relative transition-colors shadow-2xs"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadNotifCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white absolute top-1 right-1" />
                )}
              </button>

              {/* Notification Popover */}
              {notifOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-3 z-40 animate-in fade-in zoom-in-95">
                  <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Office Alerts</span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotifsRead}
                        className="text-xs font-semibold text-[#0f766e] hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        No alerts yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotif(n)}
                          className={`w-full text-left px-4 py-2.5 text-xs hover:bg-slate-50 transition-colors ${
                            n.unread ? 'bg-teal-50/40' : ''
                          }`}
                        >
                          <p className="font-medium text-slate-800 leading-snug">{n.text}</p>
                          {n.body && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>}
                          <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill / Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-50 transition-colors"
              >
                {/* Blue circular avatar with department admin initials */}
                <div className="w-9 h-9 rounded-full bg-[#2563eb] text-white font-bold text-xs flex items-center justify-center shadow-2xs">
                  {officeAdminInitials}
                </div>
                <div className="text-left hidden sm:block leading-tight">
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    {officeAdminName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Office admin
                  </div>
                </div>
              </button>

              {/* Profile Menu Dropdown */}
              {profileMenuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-40 animate-in fade-in zoom-in-95">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <div className="text-xs font-bold text-slate-900">
                      {officeAdminName}
                    </div>
                    <div className="text-[11px] text-slate-400">{activeOfficeName}</div>
                  </div>
                  <Link
                    to="/office/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    Office settings
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    Public dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      nav('/login')
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-red-600 hover:bg-red-50 font-semibold border-t border-slate-100 mt-1"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-[1600px] w-full">
          <Outlet context={{ dept: currentDeptId, office: activeOfficeName, lang }} />
        </main>
      </div>
    </div>
  )
}
