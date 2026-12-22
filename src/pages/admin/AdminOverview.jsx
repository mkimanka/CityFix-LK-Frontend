import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SUPERADMIN_DATA } from '../../data/superadminData.js'
import { fetchAdminOverview } from '../../api/admin.js'
import { fetchApiHealth } from '../../api/health.js'
import { useSocketEvent } from '../../context/SocketContext.jsx'

function mapOverviewData(apiData) {
  const total = apiData.tickets ?? 0
  const open = apiData.open ?? 0
  const resolved = apiData.resolved ?? Math.max(0, total - open)
  const resolvedPct = total > 0 ? Math.round((resolved / total) * 100) : 0
  const citizens = apiData.citizens ?? 0
  const staff = apiData.staff ?? 0
  const activeOffices = apiData.active_offices ?? 0
  const totalOffices = apiData.total_offices ?? activeOffices

  const authorities = (Array.isArray(apiData.byDepartment) ? apiData.byDepartment : []).map((d) => {
    const slaPct = d.sla_met_pct ?? 100
    const avg = Number(d.avg_days ?? 0)
    return {
      id: d.department,
      name: `${d.department} — ${d.name || d.department}`,
      open: d.open ?? 0,
      resolved: d.resolved ?? Math.max(0, (d.total ?? 0) - (d.open ?? 0)),
      avgTime: avg > 0 ? `${avg.toFixed(1)} days` : '—',
      slaMet: `${slaPct}%`,
      slaMetScore: slaPct,
    }
  })

  const categories = (Array.isArray(apiData.byCategory) ? apiData.byCategory : []).map((c) => ({
    name: c.name,
    count: (c.count ?? 0).toLocaleString(),
    countNum: c.count ?? 0,
  }))

  return {
    kpis: {
      totalReports: total.toLocaleString(),
      reportsWeeklyChange: `${open.toLocaleString()} currently open`,
      resolvedPercentage: `${resolvedPct}%`,
      resolvedCount: `${resolved.toLocaleString()} of ${total.toLocaleString()} tickets`,
      activeOffices: String(activeOffices),
      activeOfficesNote: `${activeOffices} of ${totalOffices} offices active`,
      registeredUsers: (citizens + staff).toLocaleString(),
      staffAccounts: `${citizens.toLocaleString()} citizens · ${staff.toLocaleString()} staff`,
      slaBreaches: apiData.sla_breached ?? 0,
      slaBreachesNote:
        (apiData.sla_breached ?? 0) > 0
          ? 'Open tickets past SLA deadline requiring immediate escalation review.'
          : 'All open tickets are currently within their SLA window.',
    },
    authorities: authorities.length > 0 ? authorities : SUPERADMIN_DATA.authorities,
    categories: categories.length > 0 ? categories : SUPERADMIN_DATA.categories,
    platformHealth: {
      aiEngine: 'Online',
      database: 'Healthy',
      notifications: 'Active',
      aiAccuracy: 'Live',
    },
  }
}

export default function AdminOverview() {
  const [data, setData] = useState(SUPERADMIN_DATA)
  const [loading, setLoading] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [apiHealth, setApiHealth] = useState({ status: 'checking', latencyMs: null })
  const [timeframe, setTimeframe] = useState('Monthly summary')
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)

  const checkHealth = useCallback(async (notify = false) => {
    setApiHealth((prev) => ({ ...prev, status: 'checking' }))
    try {
      const res = await fetchApiHealth()
      setApiHealth({ status: res.ok ? 'healthy' : 'offline', latencyMs: res.latencyMs })
      if (notify) {
        showToast(res.ok ? `API health OK (${res.latencyMs} ms).` : 'API health check failed.')
      }
    } catch {
      setApiHealth({ status: 'offline', latencyMs: null })
      if (notify) showToast('API server is unreachable.')
    }
  }, [])

  const loadOverview = useCallback((silent = false) => {
    if (!silent) setLoading(true)
    fetchAdminOverview()
      .then((res) => {
        setData(mapOverviewData(res))
        setIsLive(true)
      })
      .catch(() => {
        if (!silent) {
          setData(SUPERADMIN_DATA)
          setIsLive(false)
        }
      })
      .finally(() => {
        if (!silent) setLoading(false)
      })
  }, [])

  useEffect(() => {
    checkHealth(false)
    loadOverview(false)
  }, [checkHealth, loadOverview])

  // WS-5: live SLA escalation updates refresh overview KPIs
  useSocketEvent('ticket:escalated', () => loadOverview(true))

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const handleExport = (type) => {
    setExportModalOpen(false)
    showToast(`System overview report exported as ${type} successfully.`)
  }

  const maxCategoryCount = Math.max(1, ...data.categories.map((c) => c.countNum || 0))

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Page Header: Title, Subtitle, and Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              System overview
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
            All authorities and offices across Western Province, in one view.
          </p>
        </div>

        {/* Action Controls matching mockup */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          <select
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value)
              showToast(`Timeframe updated to ${e.target.value}`)
            }}
            className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs sm:text-sm rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
          >
            <option value="Monthly summary">Monthly summary</option>
            <option value="Quarterly overview">Quarterly overview</option>
            <option value="Year-to-date audit">Year-to-date audit</option>
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs sm:text-sm rounded-xl px-3.5 py-2 shadow-2xs transition cursor-pointer"
          >
            PDF
          </button>

          <Link
            to="/admin/reports"
            className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs sm:text-sm rounded-xl px-3.5 py-2 shadow-2xs transition"
          >
            Full reports
          </Link>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl px-4 py-2 shadow-xs transition cursor-pointer"
          >
            Export report
          </button>
        </div>
      </div>

      {/* Row 1: 4 KPI Cards matching mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {/* Card 1: Total reports */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">Total reports</span>
            <span className="w-2 h-2 rounded-full bg-[#0f766e]" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.totalReports}
          </div>
          <span className="text-xs font-semibold text-emerald-700 mt-1 block">
            {data.kpis.reportsWeeklyChange}
          </span>
        </div>

        {/* Card 2: Resolved */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">Resolved</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.resolvedPercentage}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {data.kpis.resolvedCount}
          </span>
        </div>

        {/* Card 3: Active offices */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">Active offices</span>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.activeOffices}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {data.kpis.activeOfficesNote}
          </span>
        </div>

        {/* Card 4: Registered users */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-slate-500">Registered users</span>
            <span className="w-2 h-2 rounded-full bg-violet-500" />
          </div>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.registeredUsers}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {data.kpis.staffAccounts}
          </span>
        </div>
      </div>

      {/* Row 2: Full-width SLA Breaches Alert Banner */}
      <Link
        to="/admin/escalations"
        className="block bg-[#fee2e2]/40 hover:bg-[#fee2e2]/65 border border-[#fca5a5] rounded-2xl p-5 sm:p-6 shadow-2xs transition group"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs sm:text-sm font-semibold text-[#991b1b]">SLA breaches</span>
            <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[#b91c1c] mt-1.5">
              {data.kpis.slaBreaches}
            </div>
            <span className="text-xs text-[#991b1b]/80 mt-1 block">
              {data.kpis.slaBreachesNote}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-[#991b1b] group-hover:translate-x-0.5 transition-transform shrink-0">
            View breaches &rarr;
          </span>
        </div>
      </Link>

      {/* Row 3: Two-Column Section (Authorities Compared on Left + Reports by Category on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Authorities compared Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-4">
              Authorities compared
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50/80 text-slate-600 rounded-lg">
                    <th className="py-2.5 px-3 rounded-l-lg font-semibold">Authority</th>
                    <th className="py-2.5 px-3 font-semibold text-right sm:text-left">Open</th>
                    <th className="py-2.5 px-3 font-semibold text-right sm:text-left">Resolved</th>
                    <th className="py-2.5 px-3 font-semibold text-right sm:text-left">Avg time</th>
                    <th className="py-2.5 px-3 rounded-r-lg font-semibold text-right">SLA met</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.authorities.map((auth) => (
                    <tr
                      key={auth.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {auth.name}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium text-right sm:text-left">
                        {auth.open}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium text-right sm:text-left">
                        {auth.resolved}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium text-right sm:text-left">
                        {auth.avgTime}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            auth.slaMetScore >= 90
                              ? 'bg-emerald-100 text-emerald-800'
                              : auth.slaMetScore >= 80
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {auth.slaMet}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Reports by category Horizontal Bar Chart */}
        <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="mb-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Reports by category
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                All offices, all time
              </p>
            </div>

            {/* Horizontal Bars */}
            <div className="space-y-3.5 pt-1">
              {data.categories.map((cat) => {
                const barWidthPercent = (cat.countNum / maxCategoryCount) * 100

                return (
                  <div key={cat.name} className="flex items-center gap-3 text-xs sm:text-sm">
                    {/* Category Label */}
                    <span className="w-20 text-slate-700 font-medium truncate text-right">
                      {cat.name}
                    </span>

                    {/* Teal Horizontal Bar */}
                    <div className="flex-1 bg-slate-100 rounded-md h-5 overflow-hidden flex items-center">
                      <div
                        className="bg-[#0f766e] h-full rounded-md transition-all duration-300"
                        style={{ width: `${barWidthPercent}%` }}
                      />
                    </div>

                    {/* Value */}
                    <span className="w-12 text-slate-900 font-bold text-right">
                      {cat.count}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Platform Health Card matching mockup */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Platform health
            </h2>
            <span className="text-[11px] font-mono text-slate-400">GET /api/health</span>
          </div>
          <button
            type="button"
            onClick={() => checkHealth(true)}
            disabled={apiHealth.status === 'checking'}
            className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            {apiHealth.status === 'checking' ? 'Checking...' : 'Check API'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-center">
          {/* API Server (live GET /api/health) */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs sm:text-sm text-slate-600 font-medium">API server</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                apiHealth.status === 'healthy'
                  ? 'bg-emerald-100 text-emerald-800'
                  : apiHealth.status === 'offline'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {apiHealth.status === 'healthy'
                ? `OK · ${apiHealth.latencyMs}ms`
                : apiHealth.status === 'offline'
                ? 'Offline'
                : 'Checking...'}
            </span>
          </div>

          {/* Database */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs sm:text-sm text-slate-600 font-medium">Database</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isLive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isLive ? data.platformHealth.database : 'Offline'}
            </span>
          </div>

          {/* Notifications */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs sm:text-sm text-slate-600 font-medium">Notifications</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              {data.platformHealth.notifications}
            </span>
          </div>

          {/* AI engine */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs sm:text-sm text-slate-600 font-medium">AI engine</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              {data.platformHealth.aiEngine}
            </span>
          </div>
        </div>
      </div>

      {/* Export Report Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Export System Overview
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Download Western Province metrics, authority comparison, and platform health reports.
            </p>

            <div className="space-y-2 mb-5">
              <button
                type="button"
                onClick={() => handleExport('PDF')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between transition"
              >
                <span>Western Province Executive Summary (PDF)</span>
                <span className="text-slate-400">.pdf</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport('Excel')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between transition"
              >
                <span>Authority Performance Metrics (Excel)</span>
                <span className="text-slate-400">.xlsx</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport('CSV')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between transition"
              >
                <span>Raw Ticket & SLA Dataset (CSV)</span>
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
