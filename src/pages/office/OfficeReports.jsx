import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { getUserOffice } from '../../data/departments.js'
import { DEPARTMENT_OFFICE_DATA } from '../../data/officeData.js'
import { DEPARTMENT_TICKETS } from '../../data/officeTicketsData.js'

export default function OfficeReports() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'
  const activeOffice = outletCtx.office || getUserOffice(user)

  const data = useMemo(
    () => DEPARTMENT_OFFICE_DATA[activeDept] || DEPARTMENT_OFFICE_DATA.RDA,
    [activeDept]
  )
  const tickets = useMemo(
    () => DEPARTMENT_TICKETS[activeDept] || DEPARTMENT_TICKETS.RDA,
    [activeDept]
  )

  const [period, setPeriod] = useState('Last 30 days')
  const [toastMsg, setToastMsg] = useState(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const handleDownloadCsv = () => {
    const header = ['Ticket ID', 'Title', 'Category', 'Priority', 'Ward', 'Status', 'SLA', 'Assigned Crew']
    const rows = tickets.map((t) => [
      t.id,
      `"${(t.title || '').replaceAll('"', '""')}"`,
      t.category,
      t.priority,
      t.ward,
      t.status,
      t.sla,
      `"${(t.assignedCrew || 'Unassigned').replaceAll('"', '""')}"`,
    ])
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cityfix-${activeDept.toLowerCase()}-report.csv`
    link.click()
    URL.revokeObjectURL(url)
    showToast(`Downloaded ${activeDept} ticket report (CSV).`)
  }

  const handlePrintPdf = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2">
          <span className="text-emerald-400">✓</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header + Export Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Reports &amp; exports
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {activeOffice} · performance metrics, SLA compliance, and downloadable records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25"
          >
            <option value="Last 7 days">Last 7 days</option>
            <option value="Last 30 days">Last 30 days</option>
            <option value="Quarter to date">Quarter to date</option>
          </select>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors"
          >
            Print / PDF
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="h-10 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs sm:text-sm font-semibold shadow-2xs transition-colors"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Period</div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 mt-1">{period}</div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Resolved this week</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {data.kpis.resolvedThisWeek}
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Avg resolution</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {data.performance.avgResolutionDays}
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Active tickets</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {tickets.length}
          </div>
        </div>
      </div>

      {/* Category & Crew Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Category breakdown
          </h2>
          <div className="space-y-3">
            {data.categories.map((cat) => (
              <div key={cat.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">{cat.name}</span>
                  <span className="text-slate-900">
                    {cat.count} ({cat.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Crew SLA Leaderboard */}
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-4">
            Crew SLA compliance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 font-semibold">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Crew</th>
                  <th className="py-2 pr-3">Tasks</th>
                  <th className="py-2 pr-3">Avg time</th>
                  <th className="py-2 text-right">SLA met</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.crews.map((crew) => (
                  <tr key={crew.name}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{crew.rank}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{crew.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{crew.tasks}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{crew.avgTime}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-700">
                      {crew.slaMet}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
