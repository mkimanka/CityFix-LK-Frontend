import { useState, useEffect } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import {
  fetchNotifications,
  formatNotifTime,
  markAllNotificationsRead,
} from '../../api/notifications.js'

const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'Crew assigned to Pothole on Pannipitiya Rd',
    body: 'RDA Western Province assigned Maintenance Crew #4 to your report (CF-1042).',
    time: '35 mins ago',
    type: 'assigned',
    unread: true,
    reportId: 'CF-1042',
  },
  {
    id: 'notif-2',
    title: 'Pipe burst near Kotte Junction is now In progress',
    body: 'NWSDB Colombo Region started excavation and pipe joint replacement (CF-1038).',
    time: '3 hours ago',
    type: 'progress',
    unread: true,
    reportId: 'CF-1038',
  },
  {
    id: 'notif-3',
    title: 'Broken streetlight, Temple Rd has been resolved',
    body: 'CEB Colombo South uploaded completion proof for CF-1012. You earned +20 impact points!',
    time: 'Yesterday',
    type: 'resolved',
    unread: true,
    reportId: 'CF-1012',
  },
]

const LANG_CODE_TO_LABEL = {
  en: 'English',
  si: 'සිංහල (Sinhala)',
  ta: 'தமிழ் (Tamil)',
}

const ACCOUNT_I18N = {
  en: {
    title: 'Account',
    subtitle: 'Your details, notifications and points.',
    profileTab: 'Profile',
    notificationsTab: 'Notifications',
    memberSince: 'Citizen · Member since March 2026',
    fullName: 'Full name',
    phone: 'Phone number',
    email: 'Email',
    language: 'Language',
    saveChanges: 'Save changes',
    changePassword: 'Change password',
    notifyMe: 'Notify me',
    notifyPush: 'Push notification when my report status changes',
    notifyEmail: 'Email me when my report is resolved',
    notifyWeekly: 'Weekly summary of issues near me',
    myImpact: 'My impact',
    reports: 'Reports',
    resolved: 'Resolved',
    points: 'Points',
    nextBadge: 'Next badge: Street Guardian',
    badges: 'Badges',
    logOut: 'Log out',
  },
  si: {
    title: 'ගිණුම',
    subtitle: 'ඔබගේ විස්තර, දැනුම්දීම් සහ ලකුණු.',
    profileTab: 'පැතිකඩ',
    notificationsTab: 'දැනුම්දීම්',
    memberSince: 'පුරවැසියෙක් · 2026 මාර්තු සිට සාමාජික',
    fullName: 'සම්පූර්ණ නම',
    phone: 'දුරකථන අංකය',
    email: 'විද්‍යුත් තැපෑල',
    language: 'භාෂාව',
    saveChanges: 'වෙනස්කම් සුරකින්න',
    changePassword: 'මුරපදය වෙනස් කරන්න',
    notifyMe: 'මට දැනුම් දෙන්න',
    notifyPush: 'මගේ වාර්තාවේ තත්ත්වය වෙනස් වූ විට Push දැනුම්දීමක් එවන්න',
    notifyEmail: 'මගේ වාර්තාව විසඳූ විට විද්‍යුත් තැපෑලක් එවන්න',
    notifyWeekly: 'මා අසල ගැටලු පිළිබඳ සතිපතා සාරාංශය',
    myImpact: 'මගේ දායකත්වය',
    reports: 'වාර්තා',
    resolved: 'විසඳූ',
    points: 'ලකුණු',
    nextBadge: 'මීළඟ පදක්කම: Street Guardian',
    badges: 'පදක්කම්',
    logOut: 'පිටවන්න',
  },
  ta: {
    title: 'கணக்கு',
    subtitle: 'உங்கள் விவரங்கள், அறிவிப்புகள் மற்றும் புள்ளிகள்.',
    profileTab: 'சுயவிவரம்',
    notificationsTab: 'அறிவிப்புகள்',
    memberSince: 'குடிமகன் · மார்ச் 2026 முதல் உறுப்பினர்',
    fullName: 'முழுப் பெயர்',
    phone: 'தொலைபேசி எண்',
    email: 'மின்னஞ்சல்',
    language: 'மொழி',
    saveChanges: 'மாற்றங்களைச் சேமி',
    changePassword: 'கடவுச்சொல்லை மாற்று',
    notifyMe: 'எனக்கு அறிவிக்கவும்',
    notifyPush: 'எனது புகார் நிலை மாறும்போது Push அறிவிப்பு',
    notifyEmail: 'எனது புகார் தீர்க்கப்படும்போது மின்னஞ்சல் அனுப்பு',
    notifyWeekly: 'என் அருகிலுள்ள சிக்கல்களின் வாராந்திர சுருக்கம்',
    myImpact: 'எனது பங்களிப்பு',
    reports: 'புகார்கள்',
    resolved: 'தீர்க்கப்பட்டது',
    points: 'புள்ளிகள்',
    nextBadge: 'அடுத்த பேட்ஜ்: Street Guardian',
    badges: 'பேட்ஜ்கள்',
    logOut: 'வெளியேறு',
  },
}

function getInitials(name) {
  const parts = (name || 'NP').trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return parts[0].slice(0, 2).toUpperCase()
}

export default function AccountPage() {
  const { user, login, logout } = useAuth()
  const nav = useNavigate()
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const setHeaderLang = outletCtx.setLang
  const [searchParams, setSearchParams] = useSearchParams()

  const t = ACCOUNT_I18N[lang] || ACCOUNT_I18N.en

  const initialTab = searchParams.get('tab') === 'notifications' ? 'notifications' : 'profile'
  const [activeTab, setActiveTab] = useState(initialTab)

  useEffect(() => {
    const paramTab = searchParams.get('tab')
    if (paramTab === 'notifications') setActiveTab('notifications')
    else if (paramTab === 'profile') setActiveTab('profile')
  }, [searchParams])

  // Profile form state
  const defaultName =
    user?.name && user.name.toLowerCase() !== 'citizen' ? user.name : 'Nimal Perera'
  const [fullName, setFullName] = useState(defaultName)
  const [phone, setPhone] = useState(user?.phone || '')
  const [email, setEmail] = useState(user?.email || '')
  const [selectedLang, setSelectedLang] = useState(user?.language || lang)
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (!user) return
    if (user.name) setFullName(user.name)
    setPhone(user.phone || '')
    setEmail(user.email || '')
    if (user.language) setSelectedLang(user.language)
  }, [user])

  // Notification preferences
  const [prefs, setPrefs] = useState({
    pushStatus: true,
    emailResolved: true,
    weeklySummary: false,
  })

  // Notifications list (live from GET /api/notifications)
  const [notifications, setNotifications] = useState([])
  const [isLiveNotifs, setIsLiveNotifs] = useState(false)
  const [notifFilter, setNotifFilter] = useState('all') // 'all' | 'unread'

  useEffect(() => {
    let cancelled = false
    fetchNotifications()
      .then((data) => {
        if (cancelled) return
        const mapped = (Array.isArray(data?.items) ? data.items : []).map((n) => {
          const lower = (n.title || '').toLowerCase()
          const type = lower.includes('resolved')
            ? 'resolved'
            : lower.includes('started') || lower.includes('progress')
              ? 'progress'
              : 'assigned'
          return {
            id: n.id,
            title: n.title,
            body: n.body || '',
            time: formatNotifTime(n.created_at),
            type,
            unread: !n.read,
            reportId: n.ticket_id ? `CF-${1000 + Number(n.ticket_id)}` : null,
          }
        })
        setNotifications(mapped)
        setIsLiveNotifs(true)
      })
      .catch(() => {
        if (cancelled) return
        setNotifications(INITIAL_NOTIFICATIONS)
        setIsLiveNotifs(false)
      })
    return () => { cancelled = true }
  }, [])

  // Change password modal state
  const [pwModalOpen, setPwModalOpen] = useState(false)
  const [pwSaved, setPwSaved] = useState(false)

  // Keep form language synced if user toggles header pills
  useEffect(() => {
    setSelectedLang(lang)
  }, [lang])

  const unreadCount = notifications.filter((n) => n.unread).length
  const totalNotifCount = notifications.length

  const switchTab = (tab) => {
    setActiveTab(tab)
    setSearchParams(tab === 'notifications' ? { tab: 'notifications' } : {})
  }

  const handleSaveProfile = (e) => {
    e.preventDefault()
    if (user) {
      login({ ...user, name: fullName.trim() || 'Nimal Perera' })
    }
    if (setHeaderLang && selectedLang !== lang) {
      setHeaderLang(selectedLang)
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2600)
  }

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
    if (isLiveNotifs) {
      await markAllNotificationsRead().catch(() => {})
    }
  }

  const toggleRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n))
    )
  }

  const handlePasswordSubmit = (e) => {
    e.preventDefault()
    setPwSaved(true)
    setTimeout(() => {
      setPwSaved(false)
      setPwModalOpen(false)
    }, 1200)
  }

  const handleLogout = () => {
    logout()
    nav('/login')
  }

  const visibleNotifications =
    notifFilter === 'unread' ? notifications.filter((n) => n.unread) : notifications

  return (
    <div className="flex min-w-0 flex-col">
      {/* Page Title */}
      <div className="mb-5">
        <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
          {t.title}
        </h1>
        <p className="text-sm text-slate-500 mt-1">{t.subtitle}</p>
      </div>

      {/* Segmented Tabs: Profile | Notifications (3) */}
      <div className="mb-5">
        <div className="inline-flex items-center bg-[#e2e8f0]/75 p-1 rounded-xl gap-0.5">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            className={`px-4 py-2 rounded-[9px] text-xs sm:text-[13px] transition-all ${
              activeTab === 'profile'
                ? 'bg-white text-slate-900 font-bold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            {t.profileTab}
          </button>
          <button
            type="button"
            onClick={() => switchTab('notifications')}
            className={`px-4 py-2 rounded-[9px] text-xs sm:text-[13px] transition-all ${
              activeTab === 'notifications'
                ? 'bg-white text-slate-900 font-bold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            {t.notificationsTab} ({unreadCount > 0 ? unreadCount : totalNotifCount})
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN (~65% / 8 cols) */}
        <div className="min-w-0 md:col-span-1 lg:col-span-8 flex flex-col gap-5">
          {activeTab === 'profile' ? (
            <>
              {/* Profile Card */}
              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 sm:p-6"
              >
                {/* Avatar & Member Info */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-full bg-[#0f766e] text-white text-xl font-bold flex items-center justify-center shrink-0 shadow-2xs">
                    {getInitials(fullName)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug">
                      {fullName || 'Nimal Perera'}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                      {t.memberSince}
                    </p>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="acc-name"
                      className="text-xs font-semibold text-slate-700"
                    >
                      {t.fullName}
                    </label>
                    <input
                      id="acc-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full min-w-0 h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="acc-phone"
                      className="text-xs font-semibold text-slate-700"
                    >
                      {t.phone}
                    </label>
                    <input
                      id="acc-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-w-0 h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 mt-4">
                  <label
                    htmlFor="acc-email"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.email}
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-w-0 h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                  />
                </div>

                <div className="flex flex-col gap-1.5 mt-4">
                  <label
                    htmlFor="acc-lang"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.language}
                  </label>
                  <div className="relative">
                    <select
                      id="acc-lang"
                      value={selectedLang}
                      onChange={(e) => setSelectedLang(e.target.value)}
                      className="w-full h-11 appearance-none rounded-xl border border-slate-200 px-3.5 pr-9 text-sm font-medium text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e] cursor-pointer"
                    >
                      {Object.entries(LANG_CODE_TO_LABEL).map(([code, label]) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 mt-5">
                  <button
                    type="submit"
                    className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-sm shadow-2xs transition-colors"
                  >
                    {t.saveChanges}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPwModalOpen(true)}
                    className="w-full sm:w-auto h-11 px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm transition-colors"
                  >
                    {t.changePassword}
                  </button>
                  {savedNotice && (
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                      ✓ Changes saved
                    </span>
                  )}
                </div>
              </form>

              {/* Notify me Preferences Card */}
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 sm:p-6">
                <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-4">
                  {t.notifyMe}
                </h2>
                <div className="flex flex-col gap-3.5">
                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.pushStatus}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, pushStatus: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyPush}</span>
                  </label>

                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.emailResolved}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, emailResolved: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyEmail}</span>
                  </label>

                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.weeklySummary}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, weeklySummary: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyWeekly}</span>
                  </label>
                </div>
              </section>
            </>
          ) : (
            /* Notifications Tab View */
            <>
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">
                      Recent notifications
                    </h2>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#ccfbf1] text-[#0f766e]">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setNotifFilter('all')}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                          notifFilter === 'all'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifFilter('unread')}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                          notifFilter === 'unread'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Unread
                      </button>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="font-semibold text-[#0f766e] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>

                {visibleNotifications.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    You&apos;re all caught up! No unread notifications.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {visibleNotifications.map((item) => {
                      const dotColor =
                        item.type === 'resolved'
                          ? 'bg-emerald-500'
                          : item.type === 'progress'
                            ? 'bg-amber-500'
                            : 'bg-blue-500'

                      return (
                        <div
                          key={item.id}
                          className={`px-5 sm:px-6 py-4 flex items-start gap-3.5 transition-colors ${
                            item.unread ? 'bg-[#f0fdfa]/60' : 'bg-white hover:bg-slate-50/70'
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                              item.unread ? dotColor : 'bg-slate-300'
                            }`}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                              <span className="text-xs text-slate-400">{item.time}</span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {item.body}
                            </p>
                            <div className="flex items-center gap-4 mt-2.5 text-xs">
                              <Link
                                to="/citizen/reports"
                                className="font-semibold text-[#0f766e] hover:underline"
                              >
                                View {item.reportId} →
                              </Link>
                              <button
                                type="button"
                                onClick={() => toggleRead(item.id)}
                                className="text-slate-500 hover:text-slate-800 font-medium"
                              >
                                {item.unread ? 'Mark as read' : 'Mark as unread'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Notification Preferences also easily reachable below */}
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 sm:p-6">
                <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-4">
                  {t.notifyMe}
                </h2>
                <div className="flex flex-col gap-3.5">
                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.pushStatus}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, pushStatus: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyPush}</span>
                  </label>
                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.emailResolved}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, emailResolved: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyEmail}</span>
                  </label>
                  <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prefs.weeklySummary}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, weeklySummary: e.target.checked }))
                      }
                      className="w-4 h-4 rounded accent-[#2563eb] cursor-pointer"
                    />
                    <span>{t.notifyWeekly}</span>
                  </label>
                </div>
              </section>
            </>
          )}
        </div>

        {/* RIGHT COLUMN (~35% / 4 cols): My impact, Badges, Log out */}
        <div className="min-w-0 md:col-span-1 lg:col-span-4 flex flex-col gap-4">
          {/* My impact Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-3.5">
              {t.myImpact}
            </h2>

            {/* 3 Soft Mint Stat Tiles */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[#f0fdfa] rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">{t.reports}</div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                  18
                </div>
              </div>
              <div className="bg-[#f0fdfa] rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">{t.resolved}</div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                  14
                </div>
              </div>
              <div className="bg-[#f0fdfa] rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">{t.points}</div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                  360
                </div>
              </div>
            </div>

            {/* Next Badge Progress Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 font-medium">{t.nextBadge}</span>
                <span className="font-bold text-slate-900">360 / 400</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0f766e] transition-all duration-500"
                  style={{ width: '90%' }}
                />
              </div>
            </div>
          </section>

          {/* Badges Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-3">
              {t.badges}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100/90 text-emerald-700">
                First report
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100/90 text-blue-700">
                10 reports
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100/90 text-amber-800">
                Top voter
              </span>
            </div>
          </section>

          {/* Log out Button */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-11 rounded-xl bg-white hover:bg-red-50/70 border border-red-300 text-red-600 font-semibold text-sm transition-colors shadow-2xs"
          >
            {t.logOut}
          </button>
        </div>
      </div>

      {/* Change Password Modal */}
      {pwModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setPwModalOpen(false)}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200"
          >
            <h3 className="text-lg font-bold text-slate-900">Change password</h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Choose a strong password of at least 8 characters.
            </p>

            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="pw-current" className="text-xs font-semibold text-slate-700">
                  Current password
                </label>
                <input
                  id="pw-current"
                  type="password"
                  required
                  placeholder="••••••••"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="pw-new" className="text-xs font-semibold text-slate-700">
                  New password
                </label>
                <input
                  id="pw-new"
                  type="password"
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="pw-confirm" className="text-xs font-semibold text-slate-700">
                  Confirm new password
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Re-enter new password"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                />
              </div>
            </div>

            {pwSaved && (
              <p className="text-xs font-semibold text-emerald-700 mt-3">
                ✓ Password updated successfully
              </p>
            )}

            <div className="flex gap-2.5 mt-5">
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Update password
              </button>
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
