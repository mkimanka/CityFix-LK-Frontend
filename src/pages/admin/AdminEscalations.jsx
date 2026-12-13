import { useMemo, useState } from 'react'
import { NATIONAL_SLA_BREACHES } from '../../data/superadminWorkflowData.js'

const SEVERITY_BADGE = {
  Critical: 'bg-red-100 text-red-700',
  Medium: 'bg-amber-100 text-amber-800',
  Low: 'bg-emerald-100 text-emerald-700',
}

export default function AdminEscalations() {
  const [breaches, setBreaches] = useState(NATIONAL_SLA_BREACHES)
  const [authorityFilter, setAuthorityFilter] = useState('All')
  const [toastMsg, setToastMsg] = useState(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const filtered = useMemo(() => {
    if (authorityFilter === 'All') return breaches
    return breaches.filter((b) => b.authority === authorityFilter)
  }, [breaches, authorityFilter])

  const pendingCount = breaches.filter((b) => b.status === 'Pending nudge').length

  const handleSendNudge = (id) => {
    setBreaches((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: 'Escalated' } : b))
    )
    showToast(`Escalation alert sent to regional office admin for ${id}.`)
  }

  const handleNudgeAll = () => {
    setBreaches((prev) => prev.map((b) => ({ ...b, status: 'Escalated' })))
    showToast('Escalation reminders sent to all overdue regional offices.')
  }

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2">
          <span className="text-emerald-400">✓</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            SLA breaches &amp; escalations
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor overdue tickets across authorities and trigger escalation alerts to office admins.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNudgeAll}
          disabled={pendingCount === 0}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            pendingCount > 0
              ? 'bg-red-600 hover:bg-red-700 text-white shadow-xs'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          Escalate all pending ({pendingCount})
        </button>
      </div>

      {/* Authority Filter Tabs */}
      <div className="inline-flex flex-wrap p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
        {['All', 'RDA', 'NWSDB', 'CEB', 'Municipal'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setAuthorityFilter(tab)}
            className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              authorityFilter === tab
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Breaches Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Office &amp; Admin</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Overdue</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">
                      {item.id} · {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {item.ward} · {item.authority}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-800">{item.office}</div>
                    <div className="text-[11px] text-slate-500">{item.admin}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        SEVERITY_BADGE[item.severity] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.severity}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-red-600 whitespace-nowrap">
                    {item.overdueBy}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        item.status === 'Escalated'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {item.status === 'Pending nudge' ? (
                      <button
                        type="button"
                        onClick={() => handleSendNudge(item.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                      >
                        Send nudge
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">Alert sent</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
