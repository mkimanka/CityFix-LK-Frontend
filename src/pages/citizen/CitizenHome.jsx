import { useEffect, useState, useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import NearbyIssuesMap from '../../components/NearbyIssuesMap.jsx'
import TicketComments from '../../components/TicketComments.jsx'
import { fetchNearbyTickets, fetchTicketById, upvoteTicket } from '../../api/tickets.js'
import { assetUrl } from '../../api/client.js'
import { formatAccuracy, getAccuratePosition } from '../../utils/geolocation.js'
import {
  CITIZEN_CATEGORIES,
  SORT_OPTIONS,
  RADIUS_OPTIONS,
  NEARBY_ISSUES,
  CITIZEN_I18N,
} from '../../data/citizenData.js'

const DEFAULT_COORDS = [6.8895, 79.908]

const CATEGORY_TO_FILTER = {
  Pothole: 'pothole',
  'Water leak': 'water',
  Garbage: 'garbage',
  Streetlight: 'streetlight',
}

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return 'Nearby'
  if (meters < 1000) return `${Math.round(meters)} m away`
  return `${(meters / 1000).toFixed(1)} km away`
}

function formatRelativeTime(iso) {
  if (!iso) return 'Recently'
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const hrs = Math.round(diffMin / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

function mapNearbyTicket(row) {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    category: CATEGORY_TO_FILTER[row.category] || 'pothole',
    photoLabel: row.category || 'Issue',
    photoUrl: assetUrl(row.photo),
    distanceM: row.distance_m ?? 0,
    distanceText: formatDistance(row.distance_m),
    upvotes: row.upvotes ?? 0,
    severity: row.priority || 'Medium',
    status: row.status || 'Pending',
    department: row.office || row.department_id || 'Assigned authority',
    reportedAt: formatRelativeTime(row.created_at),
    location:
      row.address ||
      `${Number(row.lat).toFixed(4)} N, ${Number(row.lng).toFixed(4)} E`,
    description: row.description || `${row.category} reported near this area (${row.code}).`,
    lat: Number(row.lat),
    lng: Number(row.lng),
    featured: true,
  }
}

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
}

const SEVERITY_WEIGHT = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
}

export default function CitizenHome() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const t = CITIZEN_I18N[lang] || CITIZEN_I18N.en

  const [userCoords, setUserCoords] = useState(DEFAULT_COORDS)
  const [gpsNotice, setGpsNotice] = useState('')
  const [issues, setIssues] = useState([])
  const [loadingNearby, setLoadingNearby] = useState(true)
  const [usingLiveData, setUsingLiveData] = useState(false)
  const [locating, setLocating] = useState(false)
  const [upvotedIds, setUpvotedIds] = useState(() => new Set())
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [sortBy, setSortBy] = useState('nearest')
  const [radiusIndex, setRadiusIndex] = useState(2) // Default: 2 km
  const [showAll, setShowAll] = useState(false)
  const [hoveredIssueId, setHoveredIssueId] = useState(null)
  const [selectedIssue, setSelectedIssue] = useState(null)
  const [selectedDetail, setSelectedDetail] = useState(null)
  const [upvotingId, setUpvotingId] = useState(null)
  const [upvoteError, setUpvoteError] = useState('')

  useEffect(() => {
    if (!selectedIssue || !usingLiveData) {
      setSelectedDetail(null)
      return
    }
    let cancelled = false
    setSelectedDetail(null)
    fetchTicketById(selectedIssue.id)
      .then((data) => {
        if (!cancelled) setSelectedDetail(data)
      })
      .catch(() => {
        if (!cancelled) setSelectedDetail(null)
      })
    return () => { cancelled = true }
  }, [selectedIssue?.id, usingLiveData])

  const currentRadius = RADIUS_OPTIONS[radiusIndex]

  useEffect(() => {
    let cancelled = false
    setLoadingNearby(true)
    fetchNearbyTickets({
      lat: userCoords[0],
      lng: userCoords[1],
      radius: currentRadius.value,
    })
      .then((rows) => {
        if (cancelled) return
        setIssues(Array.isArray(rows) ? rows.map(mapNearbyTicket) : [])
        setUsingLiveData(true)
      })
      .catch(() => {
        if (cancelled) return
        setIssues(NEARBY_ISSUES)
        setUsingLiveData(false)
      })
      .finally(() => {
        if (!cancelled) setLoadingNearby(false)
      })
    return () => { cancelled = true }
  }, [userCoords[0], userCoords[1], currentRadius.value])

  const handleUseMyGps = async () => {
    if (locating) return
    setGpsNotice('')
    setLocating(true)
    try {
      const pos = await getAccuratePosition({ desiredAccuracyM: 50, maxWaitMs: 4000 })
      setUserCoords([pos.lat, pos.lng])
      if (pos.accuracy > 200) {
        setGpsNotice(
          `Desktop/Wi-Fi location is approximate (${formatAccuracy(pos.accuracy)}). Click anywhere on the map to set your exact location.`
        )
      }
    } catch (err) {
      setGpsNotice(err.message || 'Could not detect GPS location.')
    } finally {
      setLocating(false)
    }
  }

  const firstName = useMemo(() => {
    if (!user?.name || user.name.toLowerCase() === 'citizen') return 'Nimali'
    return user.name.trim().split(/\s+/)[0]
  }, [user])

  // Filter issues by category and radius
  const filteredIssues = useMemo(() => {
    return issues
      .filter((issue) => {
        if (selectedCategory !== 'all' && issue.category !== selectedCategory) return false
        if (issue.distanceM > currentRadius.value) return false
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'upvotes') return b.upvotes - a.upvotes
        if (sortBy === 'severity') {
          const diff = (SEVERITY_WEIGHT[b.severity] || 0) - (SEVERITY_WEIGHT[a.severity] || 0)
          return diff !== 0 ? diff : a.distanceM - b.distanceM
        }
        return a.distanceM - b.distanceM
      })
  }, [issues, selectedCategory, sortBy, currentRadius.value])

  // On default view ("All issues" + not expanded), show the 4 primary cards matching the mockup
  const visibleListIssues = useMemo(() => {
    if (showAll || selectedCategory !== 'all') return filteredIssues
    const featured = filteredIssues.filter((i) => i.featured)
    return featured.length > 0 ? featured : filteredIssues.slice(0, 4)
  }, [filteredIssues, showAll, selectedCategory])

  const toggleUpvote = async (issueId) => {
    setUpvoteError('')
    if (usingLiveData) {
      if (upvotedIds.has(issueId) || upvotingId === issueId) return
      setUpvotingId(issueId)
      try {
        const res = await upvoteTicket(issueId)
        const nextUpvotes = res.upvotes
        setUpvotedIds((prev) => new Set(prev).add(issueId))
        setIssues((prev) =>
          prev.map((item) =>
            item.id === issueId ? { ...item, upvotes: nextUpvotes } : item
          )
        )
        setSelectedIssue((prev) =>
          prev && prev.id === issueId ? { ...prev, upvotes: nextUpvotes } : prev
        )
      } catch (err) {
        setUpvoteError(err.message || 'Could not upvote right now.')
      } finally {
        setUpvotingId(null)
      }
      return
    }

    const already = upvotedIds.has(issueId)
    setUpvotedIds((prev) => {
      const next = new Set(prev)
      if (already) next.delete(issueId)
      else next.add(issueId)
      return next
    })
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? { ...item, upvotes: item.upvotes + (already ? -1 : 1) }
          : item
      )
    )
    setSelectedIssue((prev) =>
      prev && prev.id === issueId
        ? { ...prev, upvotes: prev.upvotes + (already ? -1 : 1) }
        : prev
    )
  }

  const cycleRadius = () => {
    setRadiusIndex((idx) => (idx + 1) % RADIUS_OPTIONS.length)
  }

  return (
    <div className="flex flex-col">
      {/* Greeting Header & Report CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
            <span>{`${t.greeting}, ${firstName}`}</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            <span>{t.subtitle}</span>
          </p>
        </div>

        <Link
          to="/citizen/report"
          className="min-h-11 px-5 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm shadow-teal-900/15 hover:-translate-y-0.5 transition-all self-start sm:self-auto"
        >
          {/* Camera Icon */}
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
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span>{t.reportIssue}</span>
        </Link>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Filterable Street Grid Map Card (~65% / 8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {CITIZEN_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs transition-colors ${
                    isActive
                      ? 'bg-[#0f172a] text-white font-semibold shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  {t[cat.id] || cat.label}
                </button>
              )
            })}
          </div>

          {/* Search Radius & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={cycleRadius}
                title="Click to change search radius"
                className="text-xs sm:text-[13px] text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span>{t.searchRadius}</span>
                <span>: </span>
                <strong className="font-bold text-slate-900">
                  <span>{currentRadius.label}</span>
                </strong>
              </button>
              <button
                type="button"
                onClick={handleUseMyGps}
                disabled={locating}
                className="text-xs font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline disabled:opacity-50"
              >
                {locating ? 'Locating...' : 'Use my GPS'}
              </button>
              {usingLiveData && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Live ({filteredIssues.length})
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <label htmlFor="citizen-sort" className="text-xs sm:text-[13px] text-slate-500 font-medium">
                {t.sortBy}
              </label>
              <div className="relative">
                <select
                  id="citizen-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2 pr-8 text-xs sm:text-[13px] font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 cursor-pointer"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-500">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Street Map */}
          {gpsNotice && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 flex items-center justify-between gap-2">
              <span>{gpsNotice}</span>
              <button
                type="button"
                onClick={() => {
                  setUserCoords(DEFAULT_COORDS)
                  setGpsNotice('')
                }}
                className="font-bold text-amber-900 hover:underline shrink-0 cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
          <NearbyIssuesMap
            issues={filteredIssues}
            center={userCoords}
            onMoveCenter={(coords) => {
              setUserCoords(coords)
              setGpsNotice('')
            }}
            selectedIssueId={selectedIssue?.id}
            hoveredIssueId={hoveredIssueId}
            onSelectIssue={(issue) => setSelectedIssue(issue)}
            onHoverIssue={(id) => setHoveredIssueId(id)}
            youAreHereLabel={t.youAreHere}
            radiusM={currentRadius.value}
          />

          {/* Legend Row */}
          <div className="flex flex-wrap items-center gap-5 sm:gap-6 mt-4 pt-2 text-xs font-medium text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626] inline-block" />
              <span>{t.critical}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706] inline-block" />
              <span>{t.medium}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] inline-block" />
              <span>{t.low}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb] inline-block" />
              <span>{t.yourLocation}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Issues Near You Feed (~35% / 4 cols) */}
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-3.5 px-0.5">
            <h2 className="text-base font-bold text-slate-900">{t.issuesNearYou}</h2>
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs sm:text-sm font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline transition-colors"
            >
              {showAll ? t.showLess : t.viewAll}
            </button>
          </div>

          {loadingNearby ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-slate-500">
              Loading nearby issues...
            </div>
          ) : visibleListIssues.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-slate-500">
              No issues reported in this category within {currentRadius.label}. Try clicking Search radius to expand.
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {visibleListIssues.map((issue) => {
                const isHighlighted =
                  hoveredIssueId === issue.id || selectedIssue?.id === issue.id
                return (
                  <div
                    key={issue.id}
                    onMouseEnter={() => setHoveredIssueId(issue.id)}
                    onMouseLeave={() => setHoveredIssueId(null)}
                    onClick={() => setSelectedIssue(issue)}
                    className={`bg-white rounded-2xl border p-3.5 flex items-center gap-3.5 cursor-pointer transition-all ${
                      isHighlighted
                        ? 'border-[#0f766e]/50 shadow-sm'
                        : 'border-slate-200/80 shadow-2xs hover:border-slate-300'
                    }`}
                  >
                    {/* Photo Thumbnail */}
                    {issue.photoUrl ? (
                      <img
                        src={issue.photoUrl}
                        alt={issue.title}
                        className="w-[72px] h-[72px] rounded-xl object-cover shrink-0 bg-slate-200"
                      />
                    ) : (
                      <div className="w-[72px] h-[72px] rounded-xl bg-[#cbd5e1]/85 shrink-0 flex flex-col items-center justify-center text-center px-1.5 text-[11px] font-medium text-slate-700 leading-tight">
                        <span>Photo</span>
                        <span>{issue.photoLabel}</span>
                      </div>
                    )}

                    {/* Issue Metadata */}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[14px] font-bold text-slate-900 leading-snug truncate">
                        {issue.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span>{`${issue.distanceText} · ${issue.upvotes} ${t.upvotes}`}</span>
                      </p>

                      {/* Severity & Status Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {issue.status !== 'Resolved' && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              SEVERITY_STYLE[issue.severity] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {issue.severity}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            STATUS_STYLE[issue.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {issue.status}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Issue Detail & Upvote Modal */}
      {selectedIssue && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSelectedIssue(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {selectedIssue.photoUrl ? (
                  <img
                    src={selectedIssue.photoUrl}
                    alt={selectedIssue.title}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex flex-col items-center justify-center text-center text-[11px] font-medium text-slate-700 leading-tight">
                    <span>Photo</span>
                    <span>{selectedIssue.photoLabel}</span>
                  </div>
                )}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {selectedIssue.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedIssue.distanceText} · Reported {selectedIssue.reportedAt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-4">
              {selectedIssue.status !== 'Resolved' && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    SEVERITY_STYLE[selectedIssue.severity] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {selectedIssue.severity}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  STATUS_STYLE[selectedIssue.status] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedIssue.status}
              </span>
            </div>

            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {selectedIssue.description}
            </p>

            <div className="space-y-1.5 text-xs text-slate-600 my-4 pt-3 border-t border-slate-100">
              <div className="flex justify-between py-1">
                <span className="text-slate-500 font-medium">Location</span>
                <span className="font-semibold text-slate-800 text-right">{selectedIssue.location}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 font-medium">Assigned office</span>
                <span className="font-semibold text-slate-800 text-right">{selectedIssue.department}</span>
              </div>
            </div>

            {selectedDetail?.timeline?.length > 0 && (
              <div className="mb-4 pt-3 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Status timeline
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {selectedDetail.timeline.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-2 text-xs">
                      <span className="w-2 h-2 rounded-full bg-[#0f766e] mt-1.5 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">{ev.title}</span>
                        {ev.note && <span className="text-slate-500"> — {ev.note}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {usingLiveData && (
              <div className="mb-4 pt-3 border-t border-slate-100">
                <TicketComments
                  compact
                  ticketId={selectedIssue.id}
                  initialComments={selectedDetail?.comments || []}
                  onCommentAdded={(c) =>
                    setSelectedDetail((prev) =>
                      prev
                        ? { ...prev, comments: [...(prev.comments || []), c] }
                        : { comments: [c] }
                    )
                  }
                />
              </div>
            )}

            {upvoteError && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {upvoteError}
              </div>
            )}

            <div className="flex items-center gap-2.5 mt-5">
              <button
                type="button"
                disabled={upvotingId === selectedIssue.id || (usingLiveData && upvotedIds.has(selectedIssue.id))}
                onClick={() => toggleUpvote(selectedIssue.id)}
                className={`flex-1 py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-75 ${
                  upvotedIds.has(selectedIssue.id)
                    ? 'bg-[#ccfbf1] text-[#115e59] border border-[#0f766e]/30'
                    : 'bg-[#0f766e] hover:bg-[#115e59] text-white shadow-2xs'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m18 15-6-6-6 6" />
                </svg>
                <span>
                  {upvotingId === selectedIssue.id
                    ? 'Upvoting...'
                    : upvotedIds.has(selectedIssue.id)
                      ? 'Upvoted'
                      : 'Upvote issue'}{' '}
                  ({selectedIssue.upvotes})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50 transition-colors"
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
