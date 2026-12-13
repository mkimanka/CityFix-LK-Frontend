import { useState, useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import NearbyIssuesMap from '../../components/NearbyIssuesMap.jsx'
import {
  CITIZEN_CATEGORIES,
  SORT_OPTIONS,
  RADIUS_OPTIONS,
  NEARBY_ISSUES,
  CITIZEN_I18N,
} from '../../data/citizenData.js'

const SEVERITY_STYLE = {
  Critical: 'bg-red-100 text-red-700',
  Medium: 'bg-amber-100 text-amber-800',
  Low: 'bg-emerald-100 text-emerald-700',
}

const STATUS_STYLE = {
  Assigned: 'bg-blue-100 text-blue-700',
  'In progress': 'bg-amber-100 text-amber-800',
  Pending: 'bg-slate-200/80 text-slate-700',
  Resolved: 'bg-emerald-100 text-emerald-700',
}

const SEVERITY_WEIGHT = {
  Critical: 3,
  Medium: 2,
  Low: 1,
}

export default function CitizenHome() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const t = CITIZEN_I18N[lang] || CITIZEN_I18N.en

  const [issues, setIssues] = useState(NEARBY_ISSUES)
  const [upvotedIds, setUpvotedIds] = useState(() => new Set())
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [sortBy, setSortBy] = useState('nearest')
  const [radiusIndex, setRadiusIndex] = useState(1) // Default: 1 km
  const [showAll, setShowAll] = useState(false)
  const [hoveredIssueId, setHoveredIssueId] = useState(null)
  const [selectedIssue, setSelectedIssue] = useState(null)

  const currentRadius = RADIUS_OPTIONS[radiusIndex]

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

  const toggleUpvote = (issueId) => {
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
          <NearbyIssuesMap
            issues={filteredIssues}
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

          {visibleListIssues.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-slate-500">
              No issues reported in this category within {currentRadius.label}.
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
                    {/* Photo Placeholder Thumbnail */}
                    <div className="w-[72px] h-[72px] rounded-xl bg-[#cbd5e1]/85 shrink-0 flex flex-col items-center justify-center text-center px-1.5 text-[11px] font-medium text-slate-700 leading-tight">
                      <span>Photo</span>
                      <span>{issue.photoLabel}</span>
                    </div>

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
                <div className="w-14 h-14 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex flex-col items-center justify-center text-center text-[11px] font-medium text-slate-700 leading-tight">
                  <span>Photo</span>
                  <span>{selectedIssue.photoLabel}</span>
                </div>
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

            <div className="flex items-center gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => toggleUpvote(selectedIssue.id)}
                className={`flex-1 py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                  upvotedIds.has(selectedIssue.id)
                    ? 'bg-[#ccfbf1] text-[#115e59] border border-[#0f766e]/30'
                    : 'bg-[#0f766e] hover:bg-[#115e59] text-white shadow-2xs'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m18 15-6-6-6 6" />
                </svg>
                <span>
                  {upvotedIds.has(selectedIssue.id) ? 'Upvoted' : 'Upvote issue'} ({selectedIssue.upvotes})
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
