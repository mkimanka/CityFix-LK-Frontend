import { useCallback, useEffect, useState, useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { fetchTicketById, fetchTickets } from '../../api/tickets.js'
import { assetUrl } from '../../api/client.js'
import TicketComments from '../../components/TicketComments.jsx'
import { useSocketEvent } from '../../context/SocketContext.jsx'

function formatShortDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-LK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function mapCitizenTicket(row) {
  const status = row.status || 'Pending'
  const tabGroup =
    status === 'Pending'
      ? 'pending'
      : status === 'Resolved' || status === 'Rejected'
        ? 'resolved'
        : 'in-progress'
  return {
    id: row.code || `CF-${1000 + Number(row.id)}`,
    numericId: row.id,
    title: row.title,
    category: row.category || 'Issue',
    office: row.office || row.department_id || 'Assigned authority',
    date: formatShortDate(row.created_at),
    timestamp: row.created_at ? new Date(row.created_at).getTime() : 0,
    upvotes: row.upvotes ?? 0,
    severity: row.priority || 'Medium',
    status,
    tabGroup,
    location:
      row.address ||
      row.ward ||
      `${Number(row.lat).toFixed(4)} N, ${Number(row.lng).toFixed(4)} E`,
    description: row.description || `${row.category} reported.`,
    photoUrl: assetUrl(row.photo),
    timeline: [
      {
        step: status,
        time: formatShortDate(row.created_at),
        done: true,
        note: `Routed to ${row.office || row.department_id}`,
      },
    ],
  }
}

const MY_REPORTS_DATA = [
  {
    id: 'CF-1042',
    title: 'Pothole on Pannipitiya Rd',
    category: 'Pothole',
    office: 'RDA Western Province',
    date: '3 Nov 2026',
    timestamp: new Date('2026-11-03').getTime(),
    upvotes: 12,
    severity: 'Critical',
    status: 'Assigned',
    tabGroup: 'in-progress',
    location: 'Pannipitiya Rd, Sri Jayawardenepura Kotte',
    description:
      'Deep pothole right in the left lane near the bus stop, about 30 cm wide and causing sudden braking.',
    timeline: [
      { step: 'Reported', time: '3 Nov 2026, 8:15 AM', done: true, note: 'Submitted with photo (AI confidence 92%)' },
      { step: 'Assigned', time: '3 Nov 2026, 10:40 AM', done: true, note: 'Assigned to RDA Road Maintenance Crew #4' },
      { step: 'In progress', time: 'Scheduled', done: false, note: 'Crew en route for cold-mix patching' },
      { step: 'Resolved', time: 'Pending', done: false, note: 'Awaiting completion & photo proof' },
    ],
  },
  {
    id: 'CF-1038',
    title: 'Pipe burst near Kotte Junction',
    category: 'Water leak',
    office: 'NWSDB Colombo Region',
    date: '1 Nov 2026',
    timestamp: new Date('2026-11-01').getTime(),
    upvotes: 8,
    severity: 'Medium',
    status: 'In progress',
    tabGroup: 'in-progress',
    location: 'Kotte Junction, Main Rd',
    description:
      'Underground distribution pipe leaking onto the footpath and creating waterlogging along the shoulder.',
    timeline: [
      { step: 'Reported', time: '1 Nov 2026, 2:10 PM', done: true, note: 'Submitted with GPS pin' },
      { step: 'Assigned', time: '1 Nov 2026, 3:05 PM', done: true, note: 'Assigned to NWSDB Emergency Valve Unit' },
      { step: 'In progress', time: '2 Nov 2026, 9:00 AM', done: true, note: 'Excavation and pipe joint replacement underway' },
      { step: 'Resolved', time: 'Pending', done: false, note: 'Pressure test pending' },
    ],
  },
  {
    id: 'CF-1031',
    title: 'Garbage dump by the canal',
    category: 'Garbage dump',
    office: 'Sri Jayawardenepura Kotte MC',
    date: '30 Oct 2026',
    timestamp: new Date('2026-10-30').getTime(),
    upvotes: 5,
    severity: 'Low',
    status: 'Pending',
    tabGroup: 'pending',
    location: 'Canal Bank Rd, Pita Kotte',
    description:
      'Uncollected bags of mixed household waste left beside the canal embankment.',
    timeline: [
      { step: 'Reported', time: '30 Oct 2026, 6:45 PM', done: true, note: 'Routed to Kotte Municipal Council' },
      { step: 'Assigned', time: 'Pending', done: false, note: 'Waiting for ward collection truck scheduling' },
      { step: 'In progress', time: 'Pending', done: false, note: '' },
      { step: 'Resolved', time: 'Pending', done: false, note: '' },
    ],
  },
  {
    id: 'CF-1012',
    title: 'Broken streetlight, Temple Rd',
    category: 'Broken streetlight',
    office: 'CEB Colombo South',
    date: '22 Oct 2026',
    timestamp: new Date('2026-10-22').getTime(),
    upvotes: 3,
    severity: 'Medium',
    status: 'Resolved',
    tabGroup: 'resolved',
    location: 'Temple Rd, Ethul Kotte',
    description:
      'LED fixture above the pedestrian crossing failed completely, making night crossings unsafe.',
    timeline: [
      { step: 'Reported', time: '22 Oct 2026, 7:30 PM', done: true, note: 'Submitted with evening photo' },
      { step: 'Assigned', time: '23 Oct 2026, 8:20 AM', done: true, note: 'Assigned to CEB Street Lighting Team' },
      { step: 'In progress', time: '23 Oct 2026, 2:15 PM', done: true, note: 'Replaced faulty LED driver & bulb' },
      { step: 'Resolved', time: '23 Oct 2026, 3:00 PM', done: true, note: 'Verified working with photo proof' },
    ],
  },
  {
    id: 'CF-0987',
    title: 'Blocked drain on Nawala Rd',
    category: 'Drain blockage',
    office: 'Sri Jayawardenepura Kotte MC',
    date: '14 Oct 2026',
    timestamp: new Date('2026-10-14').getTime(),
    upvotes: 9,
    severity: 'Medium',
    status: 'Resolved',
    tabGroup: 'resolved',
    location: 'Nawala Rd, near Open University junction',
    description:
      'Stormwater culvert clogged with silt and plastic debris causing rain flooding across the lane.',
    timeline: [
      { step: 'Reported', time: '14 Oct 2026, 9:50 AM', done: true, note: 'Submitted during heavy rain' },
      { step: 'Assigned', time: '14 Oct 2026, 11:15 AM', done: true, note: 'Assigned to Kotte MC Drainage Squad' },
      { step: 'In progress', time: '15 Oct 2026, 8:30 AM', done: true, note: 'Cleared silt and flushed grate' },
      { step: 'Resolved', time: '15 Oct 2026, 1:10 PM', done: true, note: 'Drain flow restored & verified' },
    ],
  },
  {
    id: 'CF-0951',
    title: 'Fallen tree blocking footpath',
    category: 'Fallen tree',
    office: 'Sri Jayawardenepura Kotte MC',
    date: '2 Oct 2026',
    timestamp: new Date('2026-10-02').getTime(),
    upvotes: 6,
    severity: 'Critical',
    status: 'Resolved',
    tabGroup: 'resolved',
    location: 'Pagoda Rd, near school gate',
    description:
      'Large branch snapped after high winds and completely obstructed the pedestrian walkway.',
    timeline: [
      { step: 'Reported', time: '2 Oct 2026, 6:10 AM', done: true, note: 'Flagged Critical due to school walkway' },
      { step: 'Assigned', time: '2 Oct 2026, 6:45 AM', done: true, note: 'Rapid Response Tree Team dispatched' },
      { step: 'In progress', time: '2 Oct 2026, 8:00 AM', done: true, note: 'Branch cut and loaded onto lorry' },
      { step: 'Resolved', time: '2 Oct 2026, 9:30 AM', done: true, note: 'Footpath cleared and safe' },
    ],
  },
]

const SEVERITY_STYLE = {
  Critical: 'bg-red-100 text-red-700',
  High: 'bg-orange-100 text-orange-800',
  Medium: 'bg-amber-100 text-amber-800',
  Low: 'bg-emerald-100 text-emerald-700',
}

const STATUS_STYLE = {
  Assigned: 'bg-blue-100 text-blue-700',
  'In progress': 'bg-amber-100 text-amber-800',
  'Awaiting verification': 'bg-purple-100 text-purple-700',
  Pending: 'bg-slate-200/80 text-slate-700',
  Resolved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
}

const SEVERITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 }

const REPORTS_I18N = {
  en: {
    title: 'My reports',
    subtitle: 'Every issue you have reported, and where it stands.',
    reportIssue: 'Report an issue',
    all: 'All',
    pending: 'Pending',
    inProgress: 'In progress',
    resolved: 'Resolved',
    sortBy: 'Sort by',
    newest: 'Newest first',
    oldest: 'Oldest first',
    mostUpvoted: 'Most upvoted',
    highestSeverity: 'Highest severity',
    upvotes: 'upvotes',
    photo: 'Photo',
  },
  si: {
    title: 'මගේ වාර්තා',
    subtitle: 'ඔබ වාර්තා කළ සෑම ගැටලුවක්ම සහ එහි වත්මන් තත්ත්වය.',
    reportIssue: 'ගැටලුවක් වාර්තා කරන්න',
    all: 'සියල්ල',
    pending: 'පොරොත්තු',
    inProgress: 'ක්‍රියාත්මකයි',
    resolved: 'විසඳා ඇත',
    sortBy: 'පෙළගස්වන්න',
    newest: 'නවතම ඒවා මුලට',
    oldest: 'පැරණි ඒවා මුලට',
    mostUpvoted: 'වැඩිම මනාප',
    highestSeverity: 'වැඩිම බරපතලකම',
    upvotes: 'මනාප',
    photo: 'ඡායාරූපය',
  },
  ta: {
    title: 'என் புகார்கள்',
    subtitle: 'நீங்கள் புகாரளித்த ஒவ்வொரு சிக்கலும் அதன் தற்போதைய நிலையும்.',
    reportIssue: 'சிக்கலைப் புகாரளிக்கவும்',
    all: 'அனைத்தும்',
    pending: 'நிலுவையில்',
    inProgress: 'நடைபெறுகிறது',
    resolved: 'தீர்க்கப்பட்டது',
    sortBy: 'வரிசைப்படுத்து',
    newest: 'புதியவை முதலில்',
    oldest: 'பழையவை முதலில்',
    mostUpvoted: 'அதிக வாக்குகள்',
    highestSeverity: 'அதிக தீவிரம்',
    upvotes: 'வாக்குகள்',
    photo: 'புகைப்படம்',
  },
}

export default function MyReports() {
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const t = REPORTS_I18N[lang] || REPORTS_I18N.en

  const [reports, setReports] = useState([])
  const [loadingReports, setLoadingReports] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [activeTab, setActiveTab] = useState('all') // 'all' | 'pending' | 'in-progress' | 'resolved'
  const [sortBy, setSortBy] = useState('newest')
  const [selectedReport, setSelectedReport] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const loadReports = useCallback((silent = false) => {
    if (!silent) setLoadingReports(true)
    fetchTickets()
      .then((rows) => {
        setReports(Array.isArray(rows) ? rows.map(mapCitizenTicket) : [])
        setIsLive(true)
      })
      .catch(() => {
        if (!silent) {
          setReports(MY_REPORTS_DATA)
          setIsLive(false)
        }
      })
      .finally(() => {
        if (!silent) setLoadingReports(false)
      })
  }, [])

  useEffect(() => {
    loadReports(false)
  }, [loadReports])

  // WS-3: live status updates for citizen's reported tickets
  useSocketEvent('ticket:updated', () => {
    loadReports(true)
  })

  useEffect(() => {
    const targetId = selectedReport?.numericId ?? selectedReport?.id
    if (!targetId) return
    let cancelled = false
    setDetailLoading(true)
    fetchTicketById(targetId)
      .then((data) => {
        if (cancelled) return
        const mappedTimeline = (Array.isArray(data.timeline) ? data.timeline : []).map((ev) => ({
          step: ev.title,
          time: ev.created_at
            ? new Date(ev.created_at).toLocaleString('en-LK', {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })
            : '',
          done: true,
          note: [ev.note, ev.actor ? `by ${ev.actor}` : ''].filter(Boolean).join(' — '),
        }))
        setSelectedReport((prev) =>
          prev
            ? {
                ...prev,
                title: data.title || prev.title,
                status: data.status || prev.status,
                severity: data.priority || prev.severity,
                upvotes: data.upvotes ?? prev.upvotes,
                office: data.office || data.department_id || prev.office,
                location: data.address || prev.location,
                description: data.description || prev.description,
                photoUrl: assetUrl(data.photo || data.photos?.[0]?.url),
                photos: (data.photos || []).map((p) => ({ ...p, url: assetUrl(p.url) })),
                proofs: (data.proofs || []).map((p) => ({ ...p, photo_url: assetUrl(p.photo_url) })),
                comments: data.comments || [],
                timeline: mappedTimeline.length > 0 ? mappedTimeline : prev.timeline,
              }
            : prev
        )
      })
      .catch(() => {
        // Keep fallback report data when offline or mock ID
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedReport?.id])

  const counts = useMemo(() => {
    return {
      all: reports.length,
      pending: reports.filter((r) => r.tabGroup === 'pending').length,
      'in-progress': reports.filter((r) => r.tabGroup === 'in-progress').length,
      resolved: reports.filter((r) => r.tabGroup === 'resolved').length,
    }
  }, [reports])

  const tabs = [
    { id: 'all', label: `${t.all} (${counts.all})` },
    { id: 'pending', label: `${t.pending} (${counts.pending})` },
    { id: 'in-progress', label: `${t.inProgress} (${counts['in-progress']})` },
    { id: 'resolved', label: `${t.resolved} (${counts.resolved})` },
  ]

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (activeTab === 'all') return true
      return r.tabGroup === activeTab
    }).sort((a, b) => {
      if (sortBy === 'oldest') return a.timestamp - b.timestamp
      if (sortBy === 'upvotes') return b.upvotes - a.upvotes
      if (sortBy === 'severity') {
        const diff = (SEVERITY_WEIGHT[b.severity] || 0) - (SEVERITY_WEIGHT[a.severity] || 0)
        return diff !== 0 ? diff : b.timestamp - a.timestamp
      }
      return b.timestamp - a.timestamp
    })
  }, [reports, activeTab, sortBy])

  return (
    <div className="flex flex-col">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
              {t.title}
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">{t.subtitle}</p>
        </div>

        <Link
          to="/citizen/report"
          className="min-h-11 px-5 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-sm inline-flex items-center justify-center shadow-xs transition-colors self-start sm:self-auto"
        >
          {t.reportIssue}
        </Link>
      </div>

      {/* Filter Tabs & Sort Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        {/* Segmented Filter Tabs */}
        <div className="inline-flex items-center bg-[#e2e8f0]/75 p-1 rounded-xl gap-0.5 overflow-x-auto max-w-full scrollbar-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap px-4 py-2 rounded-[9px] text-xs sm:text-[13px] transition-all ${
                  isActive
                    ? 'bg-white text-slate-900 font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Sort By Select */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label htmlFor="reports-sort" className="text-xs sm:text-[13px] text-slate-500 font-medium">
            {t.sortBy}
          </label>
          <div className="relative">
            <select
              id="reports-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2 pr-9 text-xs sm:text-[13px] font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 cursor-pointer"
            >
              <option value="newest">{t.newest}</option>
              <option value="oldest">{t.oldest}</option>
              <option value="upvotes">{t.mostUpvoted}</option>
              <option value="severity">{t.highestSeverity}</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-500">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Reports List Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden divide-y divide-slate-100">
        {loadingReports ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading your reports...
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {reports.length === 0
              ? 'You have not reported any issues yet.'
              : 'No reports match this status filter.'}
          </div>
        ) : (
          filteredReports.map((report) => (
            <div
              key={report.id}
              onClick={() => setSelectedReport(report)}
              className="px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/75 transition-colors cursor-pointer group"
            >
              {/* Left: Photo Thumbnail + Title & Subline */}
              <div className="flex items-center gap-4 min-w-0 flex-1">
                {report.photoUrl ? (
                  <img
                    src={report.photoUrl}
                    alt={report.title}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex items-center justify-center text-xs font-medium text-slate-700">
                    {t.photo}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#0f766e] transition-colors truncate">
                    {report.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {report.id} · {report.category} · {report.office}
                  </p>
                </div>
              </div>

              {/* Right: Aligned Columns (Date, Upvotes, Severity Pill, Status Pill) */}
              <div className="flex flex-wrap md:flex-nowrap items-center gap-2.5 sm:gap-3 md:gap-6 shrink-0 pl-0 md:pl-0">
                <span className="text-xs sm:text-[13px] text-slate-500 whitespace-nowrap md:w-24 md:text-right">
                  {report.date}
                </span>

                <span className="text-xs sm:text-[13px] text-slate-500 whitespace-nowrap md:w-24 md:text-right">
                  {report.upvotes} {t.upvotes}
                </span>

                <div className="md:w-20 flex md:justify-center">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      SEVERITY_STYLE[report.severity] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {report.severity}
                  </span>
                </div>

                <div className="md:w-28 flex md:justify-end">
                  <span
                    className={`min-w-[104px] text-center px-3 py-1 rounded-full text-xs font-semibold ${
                      STATUS_STYLE[report.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {report.status}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Report Detail & Status Timeline Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                {selectedReport.photoUrl ? (
                  <img
                    src={selectedReport.photoUrl}
                    alt={selectedReport.title}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex items-center justify-center text-xs font-medium text-slate-700">
                    {t.photo}
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-400">
                    {selectedReport.id}
                    {detailLoading && <span className="ml-2 text-[#0f766e]">Syncing...</span>}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {selectedReport.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedReport.office} · {selectedReport.date}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span
                className={`px-3 py-0.5 rounded-full text-xs font-semibold ${
                  SEVERITY_STYLE[selectedReport.severity] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedReport.severity}
              </span>
              <span
                className={`px-3 py-0.5 rounded-full text-xs font-semibold ${
                  STATUS_STYLE[selectedReport.status] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedReport.status}
              </span>
              <span className="text-xs text-slate-500 ml-auto font-medium">
                {selectedReport.upvotes} {t.upvotes}
              </span>
            </div>

            {/* Description & Location */}
            <div className="mt-4 bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-xs space-y-1.5">
              <div className="font-semibold text-slate-700">{selectedReport.location}</div>
              <p className="text-slate-600 leading-relaxed">{selectedReport.description}</p>
            </div>

            {/* Status Progress Timeline */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Status timeline
              </h4>
              <ol className="space-y-3 border-l-2 border-slate-200 ml-2 pl-4">
                {selectedReport.timeline.map((item) => (
                  <li key={item.step} className="relative">
                    <span
                      className={`w-3 h-3 rounded-full absolute -left-[23px] top-1 border-2 border-white ${
                        item.done ? 'bg-[#0f766e]' : 'bg-slate-300'
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          item.done ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {item.step}
                      </span>
                      <span className="text-[11px] text-slate-400">{item.time}</span>
                    </div>
                    {item.note && (
                      <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
                    )}
                  </li>
                ))}
              </ol>
            </div>

            {/* Comments */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <TicketComments
                compact
                ticketId={selectedReport.numericId ?? selectedReport.id}
                initialComments={selectedReport.comments || []}
                onCommentAdded={(c) =>
                  setSelectedReport((prev) =>
                    prev ? { ...prev, comments: [...(prev.comments || []), c] } : prev
                  )
                }
              />
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
