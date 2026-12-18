import { useCallback, useEffect, useMemo, useState } from 'react'
import { EXTENDED_AUDIT_LOGS } from '../../data/superadminWorkflowData.js'
import {
  fetchAdminAuditLogs,
  formatAuditDetails,
  formatAuditTimestamp,
  mapAuditCategory,
} from '../../api/admin.js'

const CATEGORIES = ['All', 'Security', 'Dispatch', 'SLA', 'Config', 'Offices']

const CATEGORY_BADGE = {
  Security: 'bg-[#fee2e2] text-[#b91c1c]',
  Dispatch: 'bg-[#dbeafe] text-[#1d4ed8]',
  SLA: 'bg-[#fef3c7] text-[#b45309]',
  Config: 'bg-[#e0e7ff] text-[#4338ca]',
  Offices: 'bg-[#dcfce7] text-[#15803d]',
}

function escapeCsvCell(value) {
  const str = String(value ?? '')
  return `"${str.replace(/"/g, '""')}"`
}

function mapLiveAuditRow(row) {
  const detailsText = formatAuditDetails(row.details)
  return {
    id: row.id,
    category: mapAuditCategory(row.action, row.target, row.details),
    event: row.action || 'Event',
    actor: row.actor || 'System',
    target: detailsText ? `${row.target || '—'} · ${detailsText}` : row.target || '—',
    ip: row.role ? String(row.role).toUpperCase() : 'SYSTEM',
    time: formatAuditTimestamp(row.created_at),
  }
}

export default function AdminLogs() {
  const [logs, setLogs] = useState(EXTENDED_AUDIT_LOGS)
  const [isLive, setIsLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  const loadLogs = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await fetchAdminAuditLogs()
      if (Array.isArray(rows)) {
        setLogs(rows.map(mapLiveAuditRow))
        setIsLive(true)
      }
    } catch {
      // Keep fallback data if backend is unreachable
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return logs.filter((log) => {
      const matchesCategory = categoryFilter === 'All' || log.category === categoryFilter
      const matchesSearch =
        !q ||
        log.event.toLowerCase().includes(q) ||
        log.actor.toLowerCase().includes(q) ||
        log.target.toLowerCase().includes(q) ||
        log.ip.toLowerCase().includes(q)
      return matchesCategory && matchesSearch
    })
  }, [logs, categoryFilter, searchQuery])

  const handleExportCsv = () => {
    const headers = ['ID', 'Event', 'Category', 'Actor', 'Target', 'Timestamp', isLive ? 'Role' : 'IP Address']
    const rows = filteredLogs.map((l) =>
      [l.id, l.event, l.category, l.actor, l.target, l.time, l.ip].map(escapeCsvCell).join(',')
    )
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cityfix-audit-logs-${categoryFilter.toLowerCase()}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setToastMsg(`Exported ${filteredLogs.length} audit log records to CSV.`)
    setTimeout(() => setToastMsg(null), 3500)
  }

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
              System & security audit logs
            </h1>
            {isLive && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                Live
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Immutable trail of authentication events, SLA escalations, dispatches, and configuration edits.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadLogs}
            disabled={loading}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-xl shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="bg-[#0f766e] hover:bg-[#115e59] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
          >
            Export CSV ({filteredLogs.length})
          </button>
        </div>
      </div>

      {/* Category tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All'
                ? logs.length
                : logs.filter((l) => l.category === cat).length
            const active = categoryFilter === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat} <span className="opacity-70 ml-1">({count})</span>
              </button>
            )
          })}
        </div>

        <div className="w-full lg:w-72">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by actor, event, target, or IP..."
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
          />
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5">Category</th>
                <th className="py-3.5 px-5">Event</th>
                <th className="py-3.5 px-5">Actor</th>
                <th className="py-3.5 px-5">Target</th>
                <th className="py-3.5 px-5">{isLive ? 'Role' : 'IP Address'}</th>
                <th className="py-3.5 px-5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No audit log entries match the current filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          CATEGORY_BADGE[log.category] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {log.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-medium text-slate-900">{log.event}</td>
                    <td className="py-3.5 px-5 text-slate-600">{log.actor}</td>
                    <td className="py-3.5 px-5 text-slate-600 font-mono text-xs">{log.target}</td>
                    <td className="py-3.5 px-5 text-slate-500 font-mono text-xs">{log.ip}</td>
                    <td className="py-3.5 px-5 text-right text-slate-500 whitespace-nowrap">
                      {log.time}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
