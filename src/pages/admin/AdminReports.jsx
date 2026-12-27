import { useEffect, useState } from 'react'
import { SUPERADMIN_DATA } from '../../data/superadminData.js'
import { fetchAdminOverview } from '../../api/admin.js'

const TIMEFRAMES = ['Last 7 days', 'Monthly summary', 'Quarter to date', 'Annual 2026']

function mapLiveReportData(apiData) {
  const total = Number(apiData.tickets ?? 0)
  const open = Number(apiData.open ?? 0)
  const resolved = Number(apiData.resolved ?? Math.max(0, total - open))
  const resolvedPct = total > 0 ? Math.round((resolved / total) * 100) : 0
  const activeOffices = Number(apiData.active_offices ?? 0)
  const totalOffices = Number(apiData.total_offices ?? activeOffices)
  const breaches = Number(apiData.sla_breached ?? 0)

  const authorities = (Array.isArray(apiData.byDepartment) ? apiData.byDepartment : []).map((d) => {
    const slaPct = Number(d.sla_met_pct ?? 100)
    const avg = Number(d.avg_days ?? 0)
    return {
      id: d.department,
      name: d.department,
      fullName: d.name || d.department,
      open: Number(d.open ?? 0),
      resolved: Number(d.resolved ?? 0).toLocaleString(),
      avgTime: avg > 0 ? `${avg.toFixed(1)} days` : '—',
      slaMet: `${slaPct}%`,
      slaMetScore: slaPct,
    }
  })

  const categories = (Array.isArray(apiData.byCategory) ? apiData.byCategory : []).map((c) => ({
    name: c.name,
    count: Number(c.count ?? 0).toLocaleString(),
    countNum: Number(c.count ?? 0),
  }))

  return {
    kpis: {
      totalReports: total.toLocaleString(),
      reportsWeeklyChange: `${open.toLocaleString()} currently open`,
      resolvedPercentage: `${resolvedPct}%`,
      resolvedCount: `${resolved.toLocaleString()} of ${total.toLocaleString()} reports`,
      activeOffices: `${activeOffices} of ${totalOffices}`,
      activeOfficesNote: `${Math.max(0, totalOffices - activeOffices)} inactive`,
      slaBreaches: breaches,
      slaBreachesNote: breaches > 0 ? 'Open tickets past SLA deadline' : 'All open tickets within SLA',
    },
    authorities: authorities.length ? authorities : SUPERADMIN_DATA.authorities,
    categories: categories.length ? categories : SUPERADMIN_DATA.categories,
  }
}

export default function AdminReports() {
  const [timeframe, setTimeframe] = useState('Monthly summary')
  const [reportData, setReportData] = useState(SUPERADMIN_DATA)
  const [isLive, setIsLive] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchAdminOverview()
      .then((res) => {
        if (cancelled) return
        setReportData(mapLiveReportData(res))
        setIsLive(true)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const { kpis, authorities, categories } = reportData

  const handleExportCsv = () => {
    const headers = ['Authority', 'Full Name', 'Open Issues', 'Resolved Issues', 'Avg Resolution Time', 'SLA Met']
    const rows = authorities.map((a) =>
      [a.name, a.fullName, a.open, a.resolved, a.avgTime, a.slaMet]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    )
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cityfix-western-province-report-${timeframe.toLowerCase().replace(/\s+/g, '-')}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setToastMsg(`Western Province performance CSV (${timeframe}) downloaded.`)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const handlePrintPdf = () => {
    window.print()
  }

  const maxCategoryCount = Math.max(...categories.map((c) => c.countNum || 1))

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Western Province analytics &amp; reports
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Cross-authority SLA benchmarking, category breakdown, and exportable compliance summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:border-[#0f766e]"
          >
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs transition cursor-pointer"
          >
            Print / PDF
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl px-4 py-2 shadow-xs transition cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Western Province KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Total Reports ({timeframe})</span>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5">
            {kpis.totalReports}
          </div>
          <span className="text-xs text-[#15803d] font-medium mt-1 block">
            {kpis.reportsWeeklyChange}
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Resolution Rate</span>
          <div className="text-2xl sm:text-3xl font-bold text-[#0f766e] mt-1.5">
            {kpis.resolvedPercentage}
          </div>
          <span className="text-xs text-slate-500 mt-1 block">{kpis.resolvedCount}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">Active Authorities</span>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5">
            {kpis.activeOffices}
          </div>
          <span className="text-xs text-slate-500 mt-1 block">{kpis.activeOfficesNote}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">SLA Breaches</span>
          <div className="text-2xl sm:text-3xl font-bold text-[#b91c1c] mt-1.5">
            {kpis.slaBreaches}
          </div>
          <span className="text-xs text-slate-500 mt-1 block">{kpis.slaBreachesNote}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Authority SLA Comparison Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Authority performance comparison
            </h2>
            <span className="text-xs text-slate-400">{authorities.length} authorities</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Authority</th>
                  <th className="py-3 px-4 text-right">Open</th>
                  <th className="py-3 px-4 text-right">Resolved</th>
                  <th className="py-3 px-4 text-right">Avg Time</th>
                  <th className="py-3 px-5 text-right">SLA Met</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {authorities.map((auth) => (
                  <tr key={auth.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900">{auth.name}</div>
                      <div className="text-[11px] text-slate-400">{auth.fullName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-medium">
                      {auth.open}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-medium">
                      {auth.resolved}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600">{auth.avgTime}</td>
                    <td className="py-3.5 px-5 text-right">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          auth.slaMetScore >= 85
                            ? 'bg-[#dcfce7] text-[#15803d]'
                            : auth.slaMetScore >= 75
                              ? 'bg-[#fef3c7] text-[#b45309]'
                              : 'bg-[#fee2e2] text-[#b91c1c]'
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

        {/* Western Province Category Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-4">
            Reports by category
          </h2>
          <div className="space-y-4">
            {categories.map((cat) => {
              const pct = Math.round(((cat.countNum || 0) / maxCategoryCount) * 100)
              return (
                <div key={cat.name}>
                  <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                    <span className="font-medium text-slate-700">{cat.name}</span>
                    <span className="font-semibold text-slate-900">{cat.count}</span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0f766e] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
