import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_TRANSFERS } from '../../data/officeWorkflowData.js'
import { DEPARTMENT_OFFICE_DATA } from '../../data/officeData.js'

const TRANSFER_BADGE = {
  'Pending approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700',
  Declined: 'bg-red-100 text-red-700',
}

export default function OfficeTransfers() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const [transfers, setTransfers] = useState(
    () => DEPARTMENT_TRANSFERS[activeDept] || DEPARTMENT_TRANSFERS.RDA
  )
  const [filter, setFilter] = useState('All')
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    setTransfers(DEPARTMENT_TRANSFERS[activeDept] || DEPARTMENT_TRANSFERS.RDA)
  }, [activeDept])

  const officeData = DEPARTMENT_OFFICE_DATA[activeDept] || DEPARTMENT_OFFICE_DATA.RDA

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const updateStatus = (id, status, msg) => {
    setTransfers((prev) =>
      prev.map((tr) => (tr.id === id ? { ...tr, status } : tr))
    )
    showToast(msg)
  }

  const visibleTransfers =
    filter === 'All'
      ? transfers
      : transfers.filter((t) => t.direction.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2">
          <span className="text-emerald-400">✓</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Transfers &amp; SLA escalations
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Approve field engineer transfer requests, accept incoming department handoffs, and monitor urgent SLAs.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
        {['All', 'Incoming', 'Outgoing'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              filter === tab
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Transfer Requests */}
        <div className="lg:col-span-8 space-y-4">
          {visibleTransfers.length === 0 ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-8 text-center text-sm text-slate-500">
              No transfer requests in this category.
            </div>
          ) : (
            visibleTransfers.map((tr) => (
              <div
                key={tr.id}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-900">{tr.ticketId}</span>
                      <span>·</span>
                      <span className="font-semibold text-[#0f766e]">{tr.direction}</span>
                      <span>·</span>
                      <span>{tr.time}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1">{tr.title}</h2>
                    <p className="text-xs text-slate-500">{tr.location}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      TRANSFER_BADGE[tr.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tr.status}
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-700 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-900">Route: </span>
                    {tr.fromDept} → {tr.toDept}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Requested by: </span>
                    {tr.requestedBy}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Reason: </span>
                    {tr.reason}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Link
                    to={`/office/tickets/${tr.ticketId}`}
                    className="text-xs font-semibold text-[#0f766e] hover:underline"
                  >
                    View ticket →
                  </Link>

                  {tr.status === 'Pending approval' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(tr.id, 'Declined', `Declined transfer ${tr.id}.`)
                        }
                        className="h-9 px-3.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(
                            tr.id,
                            'Approved',
                            `Approved transfer for ${tr.ticketId} (${tr.toDept}).`
                          )
                        }
                        className="h-9 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                      >
                        {tr.direction.startsWith('Incoming')
                          ? 'Accept & queue'
                          : 'Approve transfer'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: SLA Escalation Watchlist */}
        <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              SLA escalation watch
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700">
              {officeData.slaAtRisk.length} urgent
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {officeData.slaAtRisk.map((item) => (
              <Link
                key={item.id}
                to={`/office/tickets/${item.id}`}
                className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 rounded-lg px-1.5 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    {item.id} · {item.category}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{item.location}</div>
                </div>
                <span className="text-xs font-bold text-red-600 shrink-0">
                  {item.timeLeft}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
