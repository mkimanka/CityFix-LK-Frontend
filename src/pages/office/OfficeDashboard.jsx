import { Fragment, useCallback, useState, useMemo, useEffect } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useAuth } from '../../context/AuthContext.jsx'
import { useSocketEvent } from '../../context/SocketContext.jsx'
import { getUserOffice } from '../../data/departments.js'
import { DEPARTMENT_OFFICE_DATA } from '../../data/officeData.js'
import { fetchTickets } from '../../api/tickets.js'
import { fetchCrews } from '../../api/crews.js'

const CAT_COLORS = ['#0f766e', '#0284c7', '#d97706', '#7c3aed', '#dc2626', '#64748b']
const PRIO_PIN_COLOR = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#d97706',
  Low: '#16a34a',
}

function buildLiveOfficeDashboard(ticketRows, crewRows, fallback) {
  const now = Date.now()
  const dayMs = 86400000
  const tickets = Array.isArray(ticketRows) ? ticketRows : []
  const crews = Array.isArray(crewRows) ? crewRows : []

  const openTickets = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Rejected')
  const newToday = tickets.filter((t) => now - new Date(t.created_at).getTime() <= dayMs).length
  const inProgress = openTickets.filter((t) => t.status !== 'Pending').length
  const resolvedThisWeek = tickets.filter(
    (t) => t.status === 'Resolved' && t.resolved_at && now - new Date(t.resolved_at).getTime() <= 7 * dayMs
  ).length
  const slaRiskList = openTickets
    .filter((t) => t.sla_breached || (t.sla_minutes_left ?? 999) <= 240)
    .sort((a, b) => (a.sla_minutes_left ?? 0) - (b.sla_minutes_left ?? 0))

  // 7-day trend
  const days = []
  const xCoords = [50, 125, 200, 275, 350, 425, 500]
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * dayMs)
    const key = d.toISOString().slice(0, 10)
    const label = d.toLocaleDateString('en-US', { weekday: 'short' })
    const count = tickets.filter((t) => (t.created_at || '').slice(0, 10) === key).length
    days.push({ day: label, count, x: xCoords[6 - i] })
  }
  const maxDay = Math.max(5, ...days.map((d) => d.count))
  const weeklyTrend = days.map((d) => ({
    ...d,
    y: Math.round(174 - (d.count / maxDay) * 140),
  }))

  // Category donut
  const catMap = new Map()
  for (const t of tickets) {
    const name = t.category || 'Other'
    catMap.set(name, (catMap.get(name) || 0) + 1)
  }
  const totalForPct = Math.max(1, tickets.length)
  const categories = [...catMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count], idx) => ({
      name,
      count,
      percentage: Math.round((count / totalForPct) * 100),
      color: CAT_COLORS[idx % CAT_COLORS.length],
    }))

  // Open ticket map pins
  const mapPins = openTickets
    .filter((t) => Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng)))
    .slice(0, 40)
    .map((t) => ({
      id: t.code || `CF-${1000 + Number(t.id)}`,
      title: t.title,
      lat: Number(t.lat),
      lng: Number(t.lng),
      color: PRIO_PIN_COLOR[t.priority] || '#0f766e',
    }))

  // SLA at risk table (top 5)
  const slaAtRisk = slaRiskList.slice(0, 5).map((t) => {
    const mins = t.sla_minutes_left ?? 0
    const timeLeft = t.sla_breached || mins <= 0
      ? 'Breached'
      : mins < 60
        ? `${mins}m`
        : `${Math.floor(mins / 60)}h ${mins % 60}m`
    return {
      id: t.code || `CF-${1000 + Number(t.id)}`,
      category: t.category || 'Issue',
      location: t.address || t.ward || t.office || 'Western Province',
      timeLeft,
      urgency: t.sla_breached || mins <= 60 ? 'high' : mins <= 180 ? 'medium' : 'low',
    }
  })

  // Avg resolution time
  const resolvedTickets = tickets.filter((t) => t.status === 'Resolved' && t.resolved_at && t.created_at)
  const avgDays = resolvedTickets.length
    ? (
        resolvedTickets.reduce(
          (sum, t) => sum + Math.max(0, new Date(t.resolved_at) - new Date(t.created_at)) / dayMs,
          0
        ) / resolvedTickets.length
      ).toFixed(1)
    : '—'

  // Crew leaderboard
  const crewStats = crews.map((c) => {
    const crewTickets = tickets.filter((t) => Number(t.assigned_crew_id) === Number(c.id))
    const crewResolved = crewTickets.filter((t) => t.status === 'Resolved')
    const crewAvg = crewResolved.length
      ? `${(
          crewResolved.reduce(
            (sum, t) => sum + Math.max(0, new Date(t.resolved_at) - new Date(t.created_at)) / 3600000,
            0
          ) / crewResolved.length
        ).toFixed(1)}h`
      : '—'
    const slaOk = crewTickets.filter((t) => !t.sla_breached).length
    const slaPct = crewTickets.length ? Math.round((slaOk / crewTickets.length) * 100) : 100
    return {
      name: `Crew ${c.code}${c.region ? ` (${c.region})` : ''}`,
      tasks: crewTickets.length,
      avgTime: crewAvg,
      slaMet: `${slaPct}%`,
      slaMetNum: slaPct,
    }
  })
  crewStats.sort((a, b) => b.tasks - a.tasks || b.slaMetNum - a.slaMetNum)
  const crewRowsRanked = crewStats.map((c, idx) => ({ rank: idx + 1, ...c }))

  return {
    ...fallback,
    kpis: {
      newToday,
      inProgress,
      resolvedThisWeek,
      slaAtRisk: slaRiskList.length,
    },
    weeklyTrend,
    yAxisTicks: [maxDay, Math.round((maxDay * 2) / 3), Math.round(maxDay / 3), 0],
    categories: categories.length ? categories : [{ name: 'No tickets yet', count: 0, percentage: 100, color: '#cbd5e1' }],
    mapPins,
    slaAtRisk,
    performance: {
      periodLabel: 'Performance, live summary',
      metricLabel: 'Avg. resolution time',
      avgResolutionDays: avgDays === '—' ? '—' : `${avgDays} days`,
    },
    crews: crewRowsRanked,
  }
}

function FitOfficePins({ pins }) {
  const map = useMap()
  useEffect(() => {
    const valid = pins.filter((p) => p.lat && p.lng)
    if (valid.length === 0) return
    const bounds = valid.map((p) => [p.lat, p.lng])
    map.fitBounds(bounds, { padding: [26, 26], maxZoom: 14 })
  }, [map, pins])
  return null
}

export default function OfficeDashboard() {
  const { user } = useAuth()
  const nav = useNavigate()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'
  const activeOffice = outletCtx.office || getUserOffice(user)

  // Retrieve department fallback data
  const fallbackData = useMemo(() => {
    return DEPARTMENT_OFFICE_DATA[activeDept] || DEPARTMENT_OFFICE_DATA.RDA
  }, [activeDept])

  const [data, setData] = useState(fallbackData)
  const [liveTickets, setLiveTickets] = useState([])
  const [isLive, setIsLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [hoveredTrend, setHoveredTrend] = useState(null)
  const [hoveredCategory, setHoveredCategory] = useState(null)
  const [selectedMapPin, setSelectedMapPin] = useState(null)
  const [hoveredMapPin, setHoveredMapPin] = useState(null)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [exportSuccessToast, setExportSuccessToast] = useState(false)

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [ticketRows, crewRows] = await Promise.all([
        fetchTickets(),
        fetchCrews().catch(() => []),
      ])
      setLiveTickets(Array.isArray(ticketRows) ? ticketRows : [])
      setData(buildLiveOfficeDashboard(ticketRows, crewRows, fallbackData))
      setIsLive(true)
    } catch {
      if (!silent) {
        setData(fallbackData)
        setIsLive(false)
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [fallbackData])

  useEffect(() => {
    loadDashboard(false)
  }, [loadDashboard])

  useSocketEvent('ticket:new', () => loadDashboard(true))
  useSocketEvent('ticket:updated', () => loadDashboard(true))
  useSocketEvent('ticket:escalated', () => loadDashboard(true))

  // Donut chart math (Radius = 50, Circumference ≈ 314.159)
  const radius = 50
  const circumference = 2 * Math.PI * radius // ~314.159

  let accumulatedPercent = 0
  const donutSegments = data.categories.map((cat) => {
    const strokeDash = (cat.percentage / 100) * circumference
    const strokeOffset = -(accumulatedPercent / 100) * circumference
    accumulatedPercent += cat.percentage
    return {
      ...cat,
      strokeDash,
      strokeOffset,
    }
  })

  const handleExport = (format) => {
    setExportModalOpen(false)
    if (format === 'PDF') {
      window.print()
    } else if (format === 'CSV' && liveTickets.length > 0) {
      const header = ['Code', 'Title', 'Category', 'Priority', 'Status', 'Office', 'Created At']
      const rows = liveTickets.map((t) =>
        [t.code, t.title, t.category, t.priority, t.status, t.office || activeOffice, t.created_at]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cityfix-${activeDept.toLowerCase()}-dashboard.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
    setExportSuccessToast(`Report exported as ${format} successfully.`)
    setTimeout(() => setExportSuccessToast(false), 3500)
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {exportSuccessToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{exportSuccessToast}</span>
        </div>
      )}

      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          {isLive && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          )}
          {loading && <span className="text-xs text-slate-400">Syncing...</span>}
        </div>
        <p className="text-sm text-slate-500 mt-1">
          Overview of open tickets, SLA performance, and field crews for {activeOffice}.
        </p>
      </div>

      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: New today */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">New today</span>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.newToday}
          </div>
        </div>

        {/* Card 2: In progress */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">In progress</span>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.inProgress}
          </div>
        </div>

        {/* Card 3: Resolved this week */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">Resolved this week</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.resolvedThisWeek}
          </div>
        </div>

        {/* Card 4: SLA at risk (soft red/pink styled card matching mockup) */}
        <div className="bg-[#fee2e2]/45 border border-[#fca5a5] rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#991b1b]">SLA at risk</span>
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[#b91c1c] mt-1.5 tabular-nums">
            {data.kpis.slaAtRisk}
          </div>
        </div>
      </div>

      {/* Row 2: Charts (Line Chart + Donut Chart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: 7-day Line Chart (Tickets per day) */}
        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Tickets per day (last 7 days)
            </h2>
            {hoveredTrend && (
              <span className="text-xs font-semibold text-[#0f766e] bg-teal-50 px-2 py-0.5 rounded-md">
                {hoveredTrend.day}: {hoveredTrend.count} tickets
              </span>
            )}
          </div>

          <div className="relative w-full h-[180px] sm:h-[200px]">
            <svg
              viewBox="0 0 540 200"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              {/* Horizontal Gridlines & Y-axis labels */}
              <g stroke="#f1f5f9" strokeWidth="1">
                <line x1="35" y1="30" x2="520" y2="30" />
                <text x="15" y="34" fill="#94a3b8" fontSize="11" textAnchor="start">
                  {(data.yAxisTicks || [30, 20, 10, 0])[0]}
                </text>

                <line x1="35" y1="78" x2="520" y2="78" />
                <text x="15" y="82" fill="#94a3b8" fontSize="11" textAnchor="start">
                  {(data.yAxisTicks || [30, 20, 10, 0])[1]}
                </text>

                <line x1="35" y1="126" x2="520" y2="126" />
                <text x="15" y="130" fill="#94a3b8" fontSize="11" textAnchor="start">
                  {(data.yAxisTicks || [30, 20, 10, 0])[2]}
                </text>

                <line x1="35" y1="174" x2="520" y2="174" />
                <text x="15" y="178" fill="#94a3b8" fontSize="11" textAnchor="start">
                  {(data.yAxisTicks || [30, 20, 10, 0])[3]}
                </text>
              </g>

              {/* Connecting Line */}
              <polyline
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={data.weeklyTrend.map((p) => `${p.x},${p.y}`).join(' ')}
              />

              {/* Data points */}
              {data.weeklyTrend.map((point) => {
                const isHovered = hoveredTrend?.day === point.day
                return (
                  <g
                    key={point.day}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredTrend(point)}
                    onMouseLeave={() => setHoveredTrend(null)}
                  >
                    {/* Invisible larger hover target */}
                    <circle cx={point.x} cy={point.y} r="14" fill="transparent" />

                    {/* Outer glow on hover */}
                    {isHovered && (
                      <circle cx={point.x} cy={point.y} r="8" fill="#0f766e" fillOpacity="0.25" />
                    )}

                    {/* Point Circle */}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={isHovered ? 5.5 : 4.5}
                      fill="#0f766e"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                      className="transition-all duration-150"
                    />

                    {/* X-axis day label */}
                    <text
                      x={point.x}
                      y="194"
                      fill={isHovered ? '#0f766e' : '#64748b'}
                      fontWeight={isHovered ? 'bold' : 'normal'}
                      fontSize="11"
                      textAnchor="middle"
                    >
                      {point.day}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </div>

        {/* Right: Donut Chart (By category) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-2">
            By category
          </h2>

          <div className="flex items-center justify-center gap-6 sm:gap-8 my-auto py-2">
            {/* SVG Donut */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0">
              <svg
                viewBox="0 0 140 140"
                className="w-full h-full transform -rotate-90"
              >
                {/* Background Ring */}
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="22"
                />

                {/* Slices */}
                {donutSegments.map((seg) => {
                  const isHovered = hoveredCategory === seg.name
                  return (
                    <circle
                      key={seg.name}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isHovered ? 25 : 22}
                      strokeDasharray={`${seg.strokeDash} ${circumference}`}
                      strokeDashoffset={seg.strokeOffset}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoveredCategory(seg.name)}
                      onMouseLeave={() => setHoveredCategory(null)}
                    />
                  )
                })}
              </svg>
            </div>

            {/* Legend list matching mockup style */}
            <div className="flex flex-col gap-3 text-xs sm:text-sm">
              {data.categories.map((cat) => {
                const isHovered = hoveredCategory === cat.name
                return (
                  <div
                    key={cat.name}
                    className={`flex items-center gap-2.5 cursor-pointer transition-opacity ${
                      hoveredCategory && !isHovered ? 'opacity-50' : 'opacity-100'
                    }`}
                    onMouseEnter={() => setHoveredCategory(cat.name)}
                    onMouseLeave={() => setHoveredCategory(null)}
                  >
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="font-medium text-slate-700">
                      {cat.name} <span className="font-semibold text-slate-900">{cat.percentage}%</span>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Open tickets map & SLA at risk table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Open tickets map */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Open tickets map
            </h2>
            <Link
              to="/office/map"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Full map →
            </Link>
          </div>

          {/* Live Leaflet Map of Department Open Tickets */}
          <div className="relative isolate z-0 w-full h-[200px] sm:h-[220px] rounded-xl overflow-hidden bg-slate-100 select-none border border-slate-200/80">
            <MapContainer
              center={[6.895, 79.91]}
              zoom={12}
              minZoom={11}
              maxZoom={16}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <FitOfficePins pins={data.mapPins} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {data.mapPins.map((pin) => {
                const isActive =
                  hoveredMapPin?.id === pin.id || selectedMapPin?.id === pin.id
                return (
                  <Fragment key={pin.id}>
                    <CircleMarker
                      center={[pin.lat || 6.895, pin.lng || 79.91]}
                      radius={isActive ? 15 : 12}
                      pathOptions={{
                        stroke: false,
                        fillColor: pin.color,
                        fillOpacity: 0.24,
                        interactive: false,
                      }}
                    />
                    <CircleMarker
                      center={[pin.lat || 6.895, pin.lng || 79.91]}
                      radius={isActive ? 9 : 7}
                      pathOptions={{
                        color: '#ffffff',
                        weight: 2,
                        fillColor: pin.color,
                        fillOpacity: 1,
                      }}
                      eventHandlers={{
                        mouseover: () => setHoveredMapPin(pin),
                        mouseout: () => setHoveredMapPin(null),
                        click: () => setSelectedMapPin(pin),
                      }}
                    />
                  </Fragment>
                )
              })}
            </MapContainer>

            {/* Hover / Selected Tooltip for Map Pin */}
            <div
              className={`absolute bottom-2 left-2 right-2 z-[1000] bg-slate-900/95 text-white px-3 py-1.5 rounded-lg text-xs flex items-center justify-between shadow-lg transition-opacity duration-150 notranslate ${
                hoveredMapPin || selectedMapPin
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none'
              }`}
              translate="no"
            >
              <span className="truncate">
                <span>{(hoveredMapPin || selectedMapPin)?.id || ''}</span>
                <span> · </span>
                <span>{(hoveredMapPin || selectedMapPin)?.title || ''}</span>
              </span>
              <Link
                to={`/office/tickets/${(hoveredMapPin || selectedMapPin)?.id || ''}`}
                className="text-teal-300 font-semibold ml-2 shrink-0 hover:underline"
              >
                <span>View</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Right: SLA at risk Table matching mockup */}
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                SLA at risk
              </h2>
              <Link
                to="/office/tickets?filter=sla_risk"
                className="text-xs font-semibold text-[#0f766e] hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-medium">
                    <th className="pb-2.5 font-medium">Ticket</th>
                    <th className="pb-2.5 font-medium">Category</th>
                    <th className="pb-2.5 font-medium">Location</th>
                    <th className="pb-2.5 font-medium text-right">Time left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.slaAtRisk.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                        No tickets currently at SLA risk.
                      </td>
                    </tr>
                  ) : (
                    data.slaAtRisk.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => nav(`/office/tickets/${t.id}`)}
                        className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 font-semibold text-slate-900">{t.id}</td>
                        <td className="py-2.5 text-slate-700">{t.category}</td>
                        <td className="py-2.5 text-slate-600 truncate max-w-[150px]">{t.location}</td>
                        <td
                          className={`py-2.5 text-right font-bold ${
                            t.urgency === 'high'
                              ? 'text-[#b91c1c]'
                              : t.urgency === 'medium'
                              ? 'text-[#c2410c]'
                              : 'text-[#b45309]'
                          }`}
                        >
                          {t.timeLeft}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Performance metric & Crew leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Performance, last 30 days */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {data.performance.periodLabel}
            </h2>
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 transition shadow-2xs"
            >
              Export report
            </button>
          </div>

          <div className="flex items-baseline justify-between mt-auto pt-6 border-t border-slate-100">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">
              {data.performance.metricLabel}
            </span>
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {data.performance.avgResolutionDays}
            </span>
          </div>
        </div>

        {/* Right: Crew leaderboard Table matching mockup */}
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-3">
              Crew leaderboard
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50/80 text-slate-600 rounded-lg">
                    <th className="py-2 px-3 rounded-l-lg font-semibold w-12">Rank</th>
                    <th className="py-2 px-3 font-semibold">Crew</th>
                    <th className="py-2 px-3 font-semibold">Tasks</th>
                    <th className="py-2 px-3 font-semibold">Avg time</th>
                    <th className="py-2 px-3 rounded-r-lg font-semibold text-right">SLA met</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.crews.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                        No crews registered in this department yet.
                      </td>
                    </tr>
                  ) : (
                    data.crews.map((crew) => (
                      <tr
                        key={crew.rank}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{crew.rank}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{crew.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{crew.tasks}</td>
                        <td className="py-2.5 px-3 text-slate-600">{crew.avgTime}</td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              crew.slaMetNum >= 92
                                ? 'bg-emerald-100 text-emerald-800'
                                : crew.slaMetNum >= 85
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {crew.slaMet}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Export Report Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Export Performance Report
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Download the 30-day ticket resolution and crew performance breakdown for {activeOffice}.
            </p>

            <div className="space-y-2 mb-5">
              <button
                type="button"
                onClick={() => handleExport('PDF')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between transition"
              >
                <span>Full Executive Report (PDF)</span>
                <span className="text-slate-400">.pdf</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport('CSV')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between transition"
              >
                <span>Raw Ticket & Crew Data (CSV)</span>
                <span className="text-slate-400">.csv</span>
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
