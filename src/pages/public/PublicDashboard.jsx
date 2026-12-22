import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CityHeatmap from '../../components/CityHeatmap.jsx'
import ThemeToggle from '../../components/ThemeToggle.jsx'
import { changeLanguage } from '../../utils/translator.js'
import { fetchPublicHeatmap, fetchPublicStats } from '../../api/public.js'
import {
  CATEGORIES,
  TIMEFRAMES,
  HOTSPOTS,
  LEADERBOARD,
  CATEGORY_STATS,
  TIMEFRAME_MULTIPLIER,
  CATEGORY_BREAKDOWN,
  PUBLIC_WEEKLY_ACTIVITY,
  PUBLIC_RECENT_UPDATES,
  I18N,
} from '../../data/dashboardData.js'

const CATEGORY_TO_DEPT = {
  potholes: 'RDA',
  water: 'NWSDB',
  garbage: 'CMC',
  streetlight: 'CEB',
}

const CATEGORY_TO_API = {
  all: null,
  potholes: 'Pothole',
  water: 'Water leak',
  garbage: 'Garbage',
  streetlight: 'Streetlight',
}

const AUTHORITY_BADGE = {
  CMC: 'bg-teal-50 text-[#0f766e] border-teal-200/80',
  NWSDB: 'bg-blue-50 text-blue-700 border-blue-200/80',
  CEB: 'bg-amber-50 text-amber-800 border-amber-200/80',
  RDA: 'bg-slate-100 text-slate-700 border-slate-200/90',
}

export default function PublicDashboard() {
  const [lang, setLang] = useState(() => localStorage.getItem('cityfix_lang') || 'en')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [timeframe, setTimeframe] = useState('30d')
  const [selectedArea, setSelectedArea] = useState(null)
  const [hoveredDay, setHoveredDay] = useState(null)
  const [toastMsg, setToastMsg] = useState(null)
  const [liveStats, setLiveStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [statsError, setStatsError] = useState(null)
  const [heatmapPoints, setHeatmapPoints] = useState(null)
  const [heatmapLoading, setHeatmapLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setStatsLoading(true)
    fetchPublicStats()
      .then((data) => {
        if (cancelled) return
        setLiveStats(data)
        setStatsError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setStatsError(err.message || 'Unable to load live stats')
      })
      .finally(() => {
        if (!cancelled) setStatsLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    setHeatmapLoading(true)
    const apiCategory = CATEGORY_TO_API[selectedCategory] || null
    fetchPublicHeatmap(apiCategory)
      .then((points) => {
        if (cancelled) return
        setHeatmapPoints(Array.isArray(points) ? points : [])
      })
      .catch(() => {
        if (cancelled) return
        setHeatmapPoints(null)
      })
      .finally(() => {
        if (!cancelled) setHeatmapLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedCategory])

  const handleLanguageChange = (newLang) => {
    setLang(newLang)
    changeLanguage(newLang)
  }

  const t = I18N[lang] || I18N.en
  const tfMeta = TIMEFRAME_MULTIPLIER[timeframe] || TIMEFRAME_MULTIPLIER['30d']

  const stats = useMemo(() => {
    if (!liveStats) return CATEGORY_STATS[selectedCategory] || CATEGORY_STATS.all

    if (selectedCategory === 'all') {
      const open = liveStats.open ?? Math.max(0, (liveStats.totalIssues ?? 0) - (liveStats.resolved ?? 0))
      return {
        score: liveStats.developmentScore ?? 0,
        resolvedRate: `${liveStats.resolutionRate ?? 0}%`,
        resolvedRateNum: liveStats.resolutionRate ?? 0,
        avgTime: `${liveStats.avgResolutionDays ?? 0} ${t.days}`,
        openCount: open,
        resolvedCount: liveStats.resolved ?? 0,
      }
    }

    const deptCode = CATEGORY_TO_DEPT[selectedCategory]
    const deptRow = liveStats.leaderboard?.find((b) => b.department === deptCode)
    if (deptRow) {
      const open = deptRow.open ?? Math.max(0, (deptRow.total ?? 0) - (deptRow.resolved ?? 0))
      return {
        score: deptRow.score ?? 0,
        resolvedRate: `${deptRow.resolutionRate ?? 0}%`,
        resolvedRateNum: deptRow.resolutionRate ?? 0,
        avgTime: `${deptRow.avgDays ?? 0} ${t.days}`,
        openCount: open,
        resolvedCount: deptRow.resolved ?? 0,
      }
    }

    return CATEGORY_STATS[selectedCategory] || CATEGORY_STATS.all
  }, [liveStats, selectedCategory, t.days])

  const leaderboardRows = useMemo(() => {
    if (!liveStats?.leaderboard?.length) return LEADERBOARD
    return liveStats.leaderboard.map((item) => ({
      rank: item.rank,
      office: item.name,
      deptId: item.department,
      avgTurnaround: `${item.avgDays} ${t.days}`,
      resolutionRate: `${item.resolutionRate}%`,
      resolutionRateNum: item.resolutionRate,
      resolvedCount: item.resolved ?? 0,
      totalCount: item.total ?? 0,
      score: item.score,
    }))
  }, [liveStats, t.days])

  const categoryBreakdown = useMemo(() => {
    if (!liveStats?.leaderboard?.length) return CATEGORY_BREAKDOWN
    const totalAll = liveStats.leaderboard.reduce((sum, b) => sum + (b.total ?? 0), 0)
    return CATEGORY_BREAKDOWN.map((cat) => {
      const deptCode = CATEGORY_TO_DEPT[cat.id]
      const deptRow = liveStats.leaderboard.find((b) => b.department === deptCode)
      const count = deptRow?.total ?? 0
      const share = totalAll > 0 ? Math.round((count / totalAll) * 100) : 0
      return { ...cat, count, share }
    })
  }, [liveStats])

  const scaledResolvedCount = liveStats
    ? stats.resolvedCount.toLocaleString()
    : Math.round(stats.resolvedCount * tfMeta.factor).toLocaleString()
  const scaledOpenCount = liveStats
    ? stats.openCount
    : Math.max(12, Math.round(stats.openCount * Math.min(tfMeta.factor, 2.2)))

  // Hotspots adjusted by live heatmap points (or category fallback if backend is offline)
  const currentHotspots = useMemo(() => {
    if (Array.isArray(heatmapPoints)) {
      const counts = new Map()
      const topCat = new Map()
      for (const pt of heatmapPoints) {
        let best = HOTSPOTS[0]
        let bestDist = Infinity
        for (const spot of HOTSPOTS) {
          const d = (spot.lat - pt.lat) ** 2 + (spot.lng - pt.lng) ** 2
          if (d < bestDist) {
            bestDist = d
            best = spot
          }
        }
        counts.set(best.id, (counts.get(best.id) || 0) + 1)
        if (!topCat.has(best.id) && pt.category) topCat.set(best.id, pt.category)
      }
      return HOTSPOTS.map((spot) => {
        const open = counts.get(spot.id) || 0
        const color = open >= 3 ? '#ef4444' : open >= 1 ? '#f59e0b' : '#10b981'
        const fillColor =
          open >= 3
            ? 'rgba(239, 68, 68, 0.42)'
            : open >= 1
              ? 'rgba(245, 158, 11, 0.42)'
              : 'rgba(16, 185, 129, 0.35)'
        return {
          ...spot,
          openIssues: open,
          color,
          fillColor,
          primaryIssue: topCat.get(spot.id) || spot.primaryIssue,
        }
      })
    }

    return HOTSPOTS.map((spot) => {
      let factor = 1.0
      if (selectedCategory !== 'all') {
        const issueText = spot.primaryIssue.toLowerCase()
        const match =
          (selectedCategory === 'potholes' && (issueText.includes('road') || issueText.includes('pothole'))) ||
          (selectedCategory === 'water' && issueText.includes('water')) ||
          (selectedCategory === 'garbage' && issueText.includes('garbage')) ||
          (selectedCategory === 'streetlight' && issueText.includes('light'))
        factor = match ? 1.15 : 0.6
      }
      return {
        ...spot,
        openIssues: Math.max(2, Math.round(spot.openIssues * factor)),
      }
    })
  }, [selectedCategory, heatmapPoints])

  // Top 4 priority hotspot towns for quick inspection
  const topPriorityHotspots = useMemo(() => {
    return [...currentHotspots]
      .sort((a, b) => b.openIssues - a.openIssues)
      .slice(0, 4)
  }, [currentHotspots])

  // Circular gauge parameters (radius = 23, circumference ≈ 144.5)
  const radius = 23
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (stats.score / 100) * circumference

  const maxWeeklyBar = Math.max(
    ...PUBLIC_WEEKLY_ACTIVITY.map((d) => Math.max(d.reported, d.resolved))
  )

  const handleDownloadOpenData = () => {
    const headers = ['Rank', 'Authority Office', 'Dept Code', 'Resolved Issues', 'Avg Turnaround', 'Resolution Rate']
    const rows = leaderboardRows.map((item) =>
      [item.rank, item.office, item.deptId, item.resolvedCount, item.avgTurnaround, item.resolutionRate]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    )
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cityfix-western-province-open-data-${timeframe}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setToastMsg('Western Province open civic dataset (.csv) downloaded.')
    setTimeout(() => setToastMsg(null), 3200)
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 antialiased flex flex-col font-sans">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 border border-slate-700">
          <span className="text-emerald-400">✓</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Navbar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs">
        <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[11px] bg-gradient-to-br from-[#14b8a6] to-[#0f766e] flex items-center justify-center text-white shadow-xs shadow-teal-900/15 group-hover:scale-[1.03] transition-transform">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                CityFix <span className="text-[#0f766e]">LK</span>
              </span>
              <span className="text-xs text-slate-400 font-medium hidden md:inline">
                {t.smartCityDashboard}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeToggle />

            {/* Language Switcher */}
            <div className="flex items-center rounded-xl border border-slate-200/80 p-0.5 bg-slate-100/80 text-[11px] sm:text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-1.5 sm:px-2.5 py-1 rounded-[8px] transition-all ${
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
                className={`px-1.5 sm:px-2.5 py-1 rounded-[8px] transition-all ${
                  lang === 'si'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Sinhala"
              >
                සිං
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-1.5 sm:px-2.5 py-1 rounded-[8px] transition-all ${
                  lang === 'ta'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Tamil"
              >
                த
              </button>
            </div>

            <Link
              to="/login"
              className="min-h-8 sm:min-h-9 px-2.5 sm:px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm inline-flex items-center transition-colors shadow-2xs"
            >
              {t.login}
            </Link>

            <Link
              to="/citizen/report"
              className="hidden sm:inline-flex min-h-9 px-4 sm:px-5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm items-center gap-1.5 shadow-sm shadow-teal-900/15 transition-all"
            >
              <span>{t.reportIssue}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-6 flex-1 space-y-5">
        {/* Hero Header & Timeframe Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[11px] font-semibold text-[#0f766e] mb-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${liveStats ? 'bg-emerald-500 animate-pulse' : statsError ? 'bg-amber-500' : 'bg-slate-400 animate-pulse'}`} />
              {liveStats
                ? `Western Province Live Civic Observatory · ${liveStats.totalIssues} total reports`
                : statsLoading
                  ? 'Connecting to live city telemetry...'
                  : 'Western Province Civic Observatory (preview mode)'}
            </div>
            <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-slate-900 leading-tight">
              {t.headline}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {t.subheadline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">{t.period}:</span>
              <div className="relative">
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value)}
                  className="appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2 pr-8 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-4 focus:ring-[#0f766e]/12 focus:border-[#0f766e] cursor-pointer"
                >
                  {TIMEFRAMES.map((tf) => (
                    <option key={tf.id} value={tf.id}>
                      {tf.label}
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
            <Link
              to="/citizen/report"
              className="sm:hidden min-h-9 px-3.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-sm shadow-teal-900/15 transition-all"
            >
              <span>{t.reportIssue}</span>
            </Link>
          </div>
        </div>

        {/* Row 1: 4 Live Telemetry KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* Card 1: Smart City Score with Radial Gauge */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex items-center gap-3.5 hover:-translate-y-0.5 hover:shadow-md transition-all">
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <svg className="w-14 h-14 -rotate-90 transform" viewBox="0 0 54 54">
                <circle cx="27" cy="27" r={radius} stroke="#e2e8f0" strokeWidth="4.5" fill="transparent" />
                <circle
                  cx="27"
                  cy="27"
                  r={radius}
                  stroke="#0f766e"
                  strokeWidth="4.5"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">
                  {stats.score}
                </span>
              </div>
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">
                {t.smartCityScore}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{t.scoreDesc}</p>
            </div>
          </div>

          {/* Card 2: Issues Resolved */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t.issuesResolved}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {tfMeta.delta}
              </span>
            </div>
            <div className="flex items-baseline gap-2 my-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                {stats.resolvedRate}
              </span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                ({scaledResolvedCount})
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#10b981] transition-all duration-700 ease-out"
                style={{ width: `${stats.resolvedRateNum}%` }}
              />
            </div>
          </div>

          {/* Card 3: Average Resolution Time */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t.avgResolutionTime}</span>
              <span className="w-2 h-2 rounded-full bg-[#0f766e]" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1 tabular-nums">
              {stats.avgTime}
            </div>
            <span className="text-[11px] font-medium text-slate-400 mt-1">
              Target SLA: &lt; 3.0 {t.days} · {tfMeta.label}
            </span>
          </div>

          {/* Card 4: Active Open Reports */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Active open issues</span>
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1 tabular-nums">
              {scaledOpenCount}
            </div>
            <span className="text-[11px] font-medium text-slate-400 mt-1">
              Across 19 Western Province hubs
            </span>
          </div>
        </div>

        {/* Row 2: Map (8 cols) + Right Analytics Column (4 cols) matched in height */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Interactive Heatmap */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {CATEGORIES.map((cat) => {
                    const isActive = selectedCategory === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs transition-all ${
                          isActive
                            ? 'bg-slate-900 text-white font-semibold shadow-xs'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        {t[cat.id === 'all' ? 'allIssues' : cat.id === 'water' ? 'waterLeak' : cat.id] || cat.label}
                      </button>
                    )
                  })}
                </div>

                <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">
                  {Array.isArray(heatmapPoints)
                    ? `${heatmapPoints.length} live open issue${heatmapPoints.length === 1 ? '' : 's'} on map`
                    : heatmapLoading
                      ? 'Loading live map points...'
                      : 'Click any hub on the map to inspect ward metrics'}
                </span>
              </div>

              <CityHeatmap
                hotspots={currentHotspots}
                livePoints={heatmapPoints}
                activeCategory={selectedCategory}
                onSelectArea={(spot) => setSelectedArea(spot)}
                selectedArea={selectedArea}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 mt-3.5 pt-3 border-t border-slate-100 text-xs font-medium text-slate-600">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                  <span>{t.manyOpenIssues}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                  <span>{t.someOpenIssues}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  <span>{t.fewOpenIssues}</span>
                </div>
              </div>
              <span className="text-[11px] text-slate-400">
                Colombo · Gampaha · Kalutara
              </span>
            </div>
          </div>

          {/* Right Column: Category Share + 7-Day Activity */}
          <div className="lg:col-span-4 flex flex-col gap-4 justify-between">
            {/* Category Breakdown (Interactive filter) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Reports by category</h2>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="text-[11px] font-semibold text-[#0f766e] hover:underline"
                  >
                    Reset filter
                  </button>
                )}
              </div>
              <div className="space-y-3">
                {categoryBreakdown.map((cat) => {
                  const isFocused = selectedCategory === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setSelectedCategory((prev) => (prev === cat.id ? 'all' : cat.id))
                      }
                      className={`w-full text-left p-2 -mx-2 rounded-xl transition-colors ${
                        isFocused ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-800">{cat.label}</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {cat.share}%{' '}
                          <span className="font-normal text-slate-400">({cat.count})</span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${cat.share}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 7-Day Reported vs Resolved Chart */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">7-day resolution pulse</h2>
                {hoveredDay ? (
                  <span className="text-[11px] font-semibold text-[#0f766e] bg-teal-50 px-2 py-0.5 rounded-md tabular-nums">
                    {hoveredDay.day}: {hoveredDay.reported} in · {hoveredDay.resolved} fixed
                  </span>
                ) : (
                  <div className="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-slate-300" /> Reported
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-[#0f766e]" /> Resolved
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
                {PUBLIC_WEEKLY_ACTIVITY.map((d) => {
                  const repH = Math.round((d.reported / maxWeeklyBar) * 100)
                  const resH = Math.round((d.resolved / maxWeeklyBar) * 100)
                  return (
                    <div
                      key={d.day}
                      onMouseEnter={() => setHoveredDay(d)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                    >
                      <div className="flex items-end gap-1 w-full justify-center flex-1">
                        <div
                          className="w-2.5 rounded-t-sm bg-slate-200 group-hover:bg-slate-300 transition-all"
                          style={{ height: `${repH}%` }}
                        />
                        <div
                          className="w-2.5 rounded-t-sm bg-[#0f766e] group-hover:bg-[#115e59] transition-all"
                          style={{ height: `${resH}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 group-hover:text-slate-900">
                        {d.day}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Priority Towns (7 cols) + Recent Field Updates Feed (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  High-activity Western Province hubs
                </h2>
                <p className="text-xs text-slate-500">
                  Click any town card to inspect open tickets, resolution speed, and responsible authorities.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0f766e] shrink-0">
                {HOTSPOTS.length} monitored areas
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {topPriorityHotspots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setSelectedArea(spot)}
                  className="text-left p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-[#0f766e]/50 hover:shadow-sm transition-all group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        {spot.district}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: spot.color }}
                      />
                    </div>
                    <div className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#0f766e] mt-1 truncate">
                      {spot.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {spot.primaryIssue}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-200/60 tabular-nums">
                    <span>
                      <strong className="text-slate-900">{spot.openIssues}</strong> open
                    </span>
                    <span>
                      <strong className="text-emerald-700">{spot.resolvedIssues}</strong> fixed
                    </span>
                    <span>{spot.avgResolution}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Live Public Field Feed */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Recent field updates
                </h2>
                <p className="text-xs text-slate-500">Latest crew actions across the province</p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>

            <div className="space-y-2.5 flex-1">
              {PUBLIC_RECENT_UPDATES.map((upd) => (
                <div
                  key={upd.id}
                  className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{upd.area}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        upd.status === 'Resolved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {upd.status}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5 line-clamp-1">{upd.title}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>{upd.authority} · {upd.id}</span>
                    <span>{upd.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 4: Department Performance Leaderboard + Open Data CSV Export */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {t.leaderboardTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Public accountability ranking across Western Province authorities.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadOpenData}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs transition-colors inline-flex items-center gap-1.5"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download open data (CSV)
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-100 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4 w-16">{t.rank}</th>
                  <th className="py-3 px-4">{t.office}</th>
                  <th className="py-3 px-4">Resolved</th>
                  <th className="py-3 px-4">{t.avgTurnaround}</th>
                  <th className="py-3 px-4 w-48">{t.resolutionRate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {leaderboardRows.map((item) => (
                  <tr key={item.rank} className="hover:bg-slate-50/70 transition-colors group">
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold tabular-nums ${
                          item.rank === 1
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.rank}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            AUTHORITY_BADGE[item.deptId] || AUTHORITY_BADGE.RDA
                          }`}
                        >
                          {item.deptId}
                        </span>
                        <span className="font-semibold text-slate-800 group-hover:text-[#0f766e] transition-colors">
                          {item.office}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 tabular-nums">
                      {item.resolvedCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {item.avgTurnaround}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden min-w-[70px]">
                          <div
                            className="h-full rounded-full bg-[#0f766e]"
                            style={{ width: `${item.resolutionRateNum}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums w-9 text-right">
                          {item.resolutionRate}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Row 5: How CityFix LK Works + Transparency Strip */}
        <div className="bg-gradient-to-br from-[#042f2e] to-[#0f766e] rounded-2xl p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
                Citizen-First Accountability
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-1">
                From citizen photo to verified street repair
              </h2>
              <p className="text-xs sm:text-sm text-teal-50/85 mt-1.5 leading-relaxed">
                Every report is geotagged, classified by YOLOv8 AI severity detection, routed to the exact Western Province authority, and verified with before-and-after proof.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              {[
                { step: '01', title: 'Snap & Pin', desc: 'Upload a photo with live GPS pin in 30 seconds.' },
                { step: '02', title: 'AI Routing', desc: 'Auto-assigned to RDA, NWSDB, CEB or Council SLA.' },
                { step: '03', title: 'Verified Fix', desc: 'Engineer uploads after-photo proof before closing.' },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5"
                >
                  <div className="text-[11px] font-bold text-teal-200">{s.step}</div>
                  <div className="text-sm font-bold text-white mt-0.5">{s.title}</div>
                  <p className="text-[11px] text-teal-100/80 mt-1 leading-snug">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Area Detail Modal */}
        {selectedArea && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setSelectedArea(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: selectedArea.color }}
                  />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {selectedArea.district} District
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      {selectedArea.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 my-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase">
                    Open issues
                  </span>
                  <div className="text-lg sm:text-xl font-bold text-red-600 mt-0.5 tabular-nums">
                    {selectedArea.openIssues}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase">
                    Resolved
                  </span>
                  <div className="text-lg sm:text-xl font-bold text-emerald-600 mt-0.5 tabular-nums">
                    {selectedArea.resolvedIssues}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 mb-5">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-500">Average resolution</span>
                  <span className="font-semibold text-slate-800">{selectedArea.avgResolution}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-500">Primary issue</span>
                  <span className="font-semibold text-slate-800">{selectedArea.primaryIssue}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="font-medium text-slate-500">Authorities in charge</span>
                  <span className="font-semibold text-slate-800">
                    {selectedArea.departments?.join(', ')}
                  </span>
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to="/citizen/report"
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs text-center transition-colors shadow-2xs"
                >
                  <span>{`Report issue in ${selectedArea.name}`}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Clean Public Footer */}
      <footer className="border-t border-slate-200/80 bg-white mt-6">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            <strong className="text-slate-800">CityFix LK</strong> · Western Province Open Civic Platform (Colombo · Gampaha · Kalutara)
          </div>
          <div className="flex items-center gap-4">
            <Link to="/citizen/report" className="font-semibold text-[#0f766e] hover:underline">
              Report an issue
            </Link>
            <Link to="/login" className="hover:text-slate-800">
              Staff &amp; Citizen Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
