import { useState, useMemo } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_OFFICE_DATA } from '../../data/officeData.js'

export default function OfficeDashboard() {
  const { user } = useAuth()
  const nav = useNavigate()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  // Retrieve department scoped data (defaults to RDA)
  const data = useMemo(() => {
    return DEPARTMENT_OFFICE_DATA[activeDept] || DEPARTMENT_OFFICE_DATA.RDA
  }, [activeDept])

  const [hoveredTrend, setHoveredTrend] = useState(null)
  const [hoveredCategory, setHoveredCategory] = useState(null)
  const [selectedMapPin, setSelectedMapPin] = useState(null)
  const [hoveredMapPin, setHoveredMapPin] = useState(null)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [exportSuccessToast, setExportSuccessToast] = useState(false)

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
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Dashboard
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {data.subtitle}
        </p>
      </div>

      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: New today */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">New today</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {data.kpis.newToday}
          </div>
        </div>

        {/* Card 2: In progress */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">In progress</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {data.kpis.inProgress}
          </div>
        </div>

        {/* Card 3: Resolved this week */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">Resolved this week</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {data.kpis.resolvedThisWeek}
          </div>
        </div>

        {/* Card 4: SLA at risk (soft red/pink styled card matching mockup) */}
        <div className="bg-[#fee2e2]/40 border border-[#fca5a5] rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-semibold text-[#991b1b]">SLA at risk</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[#b91c1c] mt-1.5">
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
                {/* 30 */}
                <line x1="35" y1="30" x2="520" y2="30" />
                <text x="15" y="34" fill="#94a3b8" fontSize="11" textAnchor="start">30</text>

                {/* 20 */}
                <line x1="35" y1="78" x2="520" y2="78" />
                <text x="15" y="82" fill="#94a3b8" fontSize="11" textAnchor="start">20</text>

                {/* 10 */}
                <line x1="35" y1="126" x2="520" y2="126" />
                <text x="15" y="130" fill="#94a3b8" fontSize="11" textAnchor="start">10</text>

                {/* 0 */}
                <line x1="35" y1="174" x2="520" y2="174" />
                <text x="15" y="178" fill="#94a3b8" fontSize="11" textAnchor="start">0</text>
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
              to="/office/tickets"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Full map →
            </Link>
          </div>

          {/* Stylized Street Grid matching mockup */}
          <div className="relative w-full h-[180px] sm:h-[195px] rounded-xl overflow-hidden bg-white select-none border border-slate-100 p-2">
            <svg
              viewBox="0 0 340 180"
              className="w-full h-full"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Map of open tickets"
            >
              {/* Background Roads (white corridors) */}
              <rect width="340" height="180" fill="#ffffff" />

              {/* City Blocks (soft grey rounded blocks, 3 rows × 2 cols matching mockup) */}
              <g fill="#e8edf2">
                {/* Row 1 */}
                <rect x="10" y="8" width="95" height="42" rx="4" />
                <rect x="115" y="8" width="105" height="42" rx="4" />
                <rect x="230" y="8" width="100" height="42" rx="4" />

                {/* Row 2 */}
                <rect x="10" y="58" width="95" height="42" rx="4" />
                <rect x="115" y="58" width="105" height="42" rx="4" />
                <rect x="230" y="58" width="100" height="42" rx="4" />

                {/* Row 3 */}
                <rect x="10" y="108" width="95" height="42" rx="4" />
                <rect x="115" y="108" width="105" height="42" rx="4" />
                <rect x="230" y="108" width="100" height="42" rx="4" />
              </g>

              {/* Map Pins on the Streets matching exact positions from screenshot */}
              {/* Pin 1: Red (Critical) on left vertical street between Row 1 and 2 */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[0])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[0])}
              >
                <circle cx="108" cy="46" r="6.5" fill="#dc2626" />
                <circle cx="108" cy="46" r="11" fill="#dc2626" fillOpacity="0.2" />
              </g>

              {/* Pin 2: Amber (Medium) at upper center cross street */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[1])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[1])}
              >
                <circle cx="224" cy="38" r="6.5" fill="#d97706" />
                <circle cx="224" cy="38" r="11" fill="#d97706" fillOpacity="0.2" />
              </g>

              {/* Pin 3: Green (Low) in center street */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[2])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[2])}
              >
                <circle cx="224" cy="74" r="6.5" fill="#16a34a" />
                <circle cx="224" cy="74" r="11" fill="#16a34a" fillOpacity="0.2" />
              </g>

              {/* Pin 4: Amber (Medium) at lower-left */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[3])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[3])}
              >
                <circle cx="68" cy="104" r="6.5" fill="#d97706" />
                <circle cx="68" cy="104" r="11" fill="#d97706" fillOpacity="0.2" />
              </g>

              {/* Pin 5: Green (Low) at lower-center */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[4] || data.mapPins[2])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[4] || data.mapPins[2])}
              >
                <circle cx="168" cy="104" r="6.5" fill="#16a34a" />
                <circle cx="168" cy="104" r="11" fill="#16a34a" fillOpacity="0.2" />
              </g>

              {/* Pin 6: Red (Critical) at lower-right */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMapPin(data.mapPins[5] || data.mapPins[0])}
                onMouseLeave={() => setHoveredMapPin(null)}
                onClick={() => setSelectedMapPin(data.mapPins[5] || data.mapPins[0])}
              >
                <circle cx="282" cy="104" r="6.5" fill="#dc2626" />
                <circle cx="282" cy="104" r="11" fill="#dc2626" fillOpacity="0.2" />
              </g>
            </svg>

            {/* Hover Tooltip for Map Pin */}
            {(hoveredMapPin || selectedMapPin) && (
              <div className="absolute bottom-2 left-2 right-2 bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs flex items-center justify-between shadow-lg">
                <span className="truncate">
                  {(hoveredMapPin || selectedMapPin).id} · {(hoveredMapPin || selectedMapPin).title}
                </span>
                <Link
                  to={`/office/tickets/${(hoveredMapPin || selectedMapPin).id}`}
                  className="text-teal-300 font-semibold ml-2 shrink-0 hover:underline"
                >
                  View
                </Link>
              </div>
            )}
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
                  {data.slaAtRisk.map((t) => (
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
                  ))}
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
                  {data.crews.map((crew) => (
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
                  ))}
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
              Download the 30-day ticket resolution and crew performance breakdown for {data.office}.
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
