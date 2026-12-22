import { useState, useRef, useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getDept, getRole, getUserOffice } from '../data/departments.js'
import { Logo } from '../components/ui.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { CITIZEN_NOTIFICATIONS, CITIZEN_I18N } from '../data/citizenData.js'
import { ENGINEER_PROFILES } from '../data/engineerTasks.js'
import { changeLanguage } from '../utils/translator.js'
import {
  fetchNotifications,
  formatNotifTime,
  markAllNotificationsRead,
} from '../api/notifications.js'
import { useSocketEvent } from '../context/SocketContext.jsx'

function getProfileMeta(user) {
  if (user?.role === 'engineer') {
    const profile = ENGINEER_PROFILES[user.dept] || ENGINEER_PROFILES.RDA
    const customName =
      user.name && user.name.toLowerCase() !== 'engineer' ? user.name : profile.name
    const parts = customName.trim().split(/\s+/)
    const initials =
      parts.length >= 2
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : profile.initials
    const crewLabel = user.crewCode
      ? `Crew ${user.crewCode}`
      : user.ward
        ? `${user.dept || 'Field'} · ${user.ward}`
        : profile.crew
    return { name: customName, initials, crew: crewLabel }
  }

  if (!user?.name || user.name.toLowerCase() === 'citizen') {
    return { name: 'Nimal Perera', initials: 'NP', crew: null }
  }
  const parts = user.name.trim().split(/\s+/)
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : parts[0].slice(0, 2).toUpperCase()
  return { name: user.name, initials, crew: null }
}

// Header navigation: used by Citizen and Field engineer.
export default function TopNavLayout({ links }) {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const isAccountPage = location.pathname === '/citizen/account'
  const isEngineer = user?.role === 'engineer'
  const staff = getRole(user.role)?.staff
  const profile = getProfileMeta(user)
  const dept = staff ? getDept(user.dept) : null
  const activeOfficeName = staff ? getUserOffice(user) : null

  const [lang, setLang] = useState(() => localStorage.getItem('cityfix_lang') || 'en')
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [isLiveNotifs, setIsLiveNotifs] = useState(false)
  const dropdownRef = useRef(null)

  const loadNotifications = () => {
    fetchNotifications()
      .then((data) => {
        const mapped = (Array.isArray(data?.items) ? data.items : []).map((n) => ({
          id: n.id,
          ticketId: n.ticket_id,
          title: n.title,
          body: n.body || '',
          unread: !n.read,
          time: formatNotifTime(n.created_at),
        }))
        setNotifications(mapped)
        setIsLiveNotifs(true)
      })
      .catch(() => {
        setNotifications((prev) => (prev.length ? prev : CITIZEN_NOTIFICATIONS))
        setIsLiveNotifs(false)
      })
  }

  useEffect(() => {
    loadNotifications()
    const id = setInterval(loadNotifications, 30000)
    return () => clearInterval(id)
  }, [user?.id])

  // WS-1: live push notification into the bell dropdown
  useSocketEvent('notification', (n) => {
    if (!n) return
    const item = {
      id: n.id ?? `ws-${Date.now()}`,
      ticketId: n.ticket_id,
      title: n.title || 'New notification',
      body: n.body || '',
      unread: !n.read,
      time: formatNotifTime(n.created_at || new Date().toISOString()),
    }
    setNotifications((prev) => {
      if (prev.some((p) => p.id === item.id)) return prev
      return [item, ...prev]
    })
    setIsLiveNotifs(true)
  })

  const handleLanguageChange = (newLang) => {
    setLang(newLang)
    changeLanguage(newLang)
  }

  const unreadCount = notifications.filter((n) => n.unread).length
  const t = CITIZEN_I18N[lang] || CITIZEN_I18N.en

  // Close popovers when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false)
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const getLinkLabel = (l) => {
    if (l.to === '/citizen/home') return t.navHome
    if (l.to === '/citizen/report') return t.navReport
    if (l.to === '/citizen/reports') return t.navMyReports
    return l.label
  }

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
    if (isLiveNotifs) {
      await markAllNotificationsRead().catch(() => {})
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs">
        <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Logo + optional Role Badge + Desktop Nav Links */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-6">
            <div className="flex items-center gap-2.5 shrink-0">
              <Link to={staff ? '/engineer/tasks' : '/citizen/home'}>
                <Logo />
              </Link>
              {isEngineer && (
                <span className="hidden lg:inline-flex px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                  Field engineer
                </span>
              )}
            </div>

            <nav className="hidden md:flex min-w-0 items-center gap-1.5">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    `min-h-9 px-3.5 sm:px-4 flex items-center rounded-[10px] text-sm whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#ccfbf1] text-[#115e59] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium'
                    }`
                  }
                >
                  {getLinkLabel(l)}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0" ref={dropdownRef}>
            <ThemeToggle />

            {isEngineer ? (
              /* Engineer Header Right: Department Pill */
              <>
                {activeOfficeName && (
                  <span className="px-3.5 py-1.5 rounded-full bg-slate-100/90 border border-slate-200/70 text-slate-800 text-xs font-semibold hidden lg:inline-flex items-center max-w-[220px] truncate">
                    {activeOfficeName}
                  </span>
                )}
              </>
            ) : (
              /* Citizen Header Right: Language Switcher */
              <div className="flex items-center rounded-xl border border-slate-200/80 p-0.5 bg-slate-100/80 text-[11px] sm:text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-[8px] sm:rounded-[9px] transition-all ${
                    lang === 'en'
                      ? 'bg-[#0f766e] text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="English"
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('si')}
                  className={`h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-[8px] sm:rounded-[9px] transition-all ${
                    lang === 'si'
                      ? 'bg-[#0f766e] text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="සිංහල"
                >
                  සිං
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('ta')}
                  className={`h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-[8px] sm:rounded-[9px] transition-all ${
                    lang === 'ta'
                      ? 'bg-[#0f766e] text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="தமிழ்"
                >
                  த
                </button>
              </div>
            )}

            {/* Live Notification Bell (Citizen & Field Engineer) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !notifOpen
                  setNotifOpen(nextOpen)
                  setMenuOpen(false)
                  if (nextOpen) loadNotifications()
                }}
                aria-label="Notifications"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 relative transition-colors"
              >
                <svg
                  width="18"
                  height="18"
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
                {unreadCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white absolute top-1.5 right-1.5" />
                )}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-3 z-40">
                  <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-[#0f766e] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false)
                            if (isEngineer && n.ticketId) nav(`/engineer/tasks/${n.ticketId}`)
                            else if (!isEngineer) nav('/citizen/reports')
                          }}
                          className={`w-full text-left px-4 py-2.5 text-xs hover:bg-slate-50 transition-colors ${
                            n.unread ? 'bg-teal-50/40' : ''
                          }`}
                        >
                          <p className="font-semibold text-slate-800 leading-snug">{n.title}</p>
                          {n.body && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>
                          )}
                          <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>
                        </button>
                      ))
                    )}
                  </div>
                  {!isEngineer && (
                    <div className="px-4 pt-2 border-t border-slate-100">
                      <Link
                        to="/citizen/account?tab=notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-semibold text-[#0f766e] hover:underline"
                      >
                        View all notifications →
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Avatar Circle (Blue SP for Engineer, Teal NP for Citizen) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((o) => !o)
                  setNotifOpen(false)
                }}
                aria-label="Account menu"
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full text-white font-bold text-xs sm:text-sm flex items-center justify-center shadow-2xs transition-all ${
                  isEngineer
                    ? 'bg-[#2563eb] hover:bg-[#1d4ed8]'
                    : `bg-[#0f766e] hover:bg-[#115e59] ${
                        isAccountPage ? 'ring-4 ring-[#99f6e4]/90' : ''
                      }`
                }`}
              >
                {profile.initials}
              </button>

              {menuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-60 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-40">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <div className="text-sm font-bold text-slate-900">{profile.name}</div>
                    <div className="text-xs text-slate-500">
                      {isEngineer
                        ? `${profile.crew} · ${activeOfficeName || dept?.office}`
                        : 'Citizen account'}
                    </div>
                  </div>
                  {!staff && (
                    <Link
                      to="/citizen/account"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 font-medium"
                    >
                      Account & notifications
                    </Link>
                  )}
                  <Link
                    to="/"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    Public dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      nav('/login')
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 font-semibold border-t border-slate-100 mt-1"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Strip (1-tap tabs on phones & small tablets) */}
        <nav className="flex md:hidden items-center gap-1.5 px-3 pb-2.5 overflow-x-auto scrollbar-none">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `min-h-8 px-3 py-1 flex items-center rounded-[9px] text-xs whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#ccfbf1] text-[#115e59] font-semibold'
                    : 'bg-slate-100/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`
              }
            >
              {getLinkLabel(l)}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-6 flex-1">
        <Outlet context={{ lang, setLang }} />
      </main>
    </div>
  )
}
