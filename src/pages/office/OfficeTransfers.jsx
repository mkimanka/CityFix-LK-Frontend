import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_TRANSFERS } from '../../data/officeWorkflowData.js'
import { DEPARTMENT_OFFICE_DATA } from '../../data/officeData.js'
import { decideTransfer, fetchTickets, fetchTransfers } from '../../api/tickets.js'

const TRANSFER_BADGE = {
  'Pending approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700',
  Declined: 'bg-red-100 text-red-700',
}

function formatTime(iso) {
  if (!iso) return 'Recently'
  return new Date(iso).toLocaleString('en-LK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function mapTransferRow(row, activeDept) {
  const isIncoming = row.to_dept === activeDept
  return {
    id: row.id,
    ticketId: row.ticket_code || `CF-${1000 + Number(row.ticket_id)}`,
    title: row.title,
    location: row.address || row.ward || 'Western Province',
    direction: isIncoming ? `Incoming from ${row.from_dept}` : `Outgoing to ${row.to_dept}`,
    isIncoming,
    fromDept: row.from_dept,
    toDept: row.to_dept,
    requestedBy: row.requested_by_name || 'Office admin',
    reason: row.reason || 'Department reassignment requested',
    status: row.status,
    time: formatTime(row.created_at),
  }
}

export default function OfficeTransfers() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const [transfers, setTransfers] = useState([])
  const [slaList, setSlaList] = useState([])
  const [loading, setLoading] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [filter, setFilter] = useState('All')
  const [toastMsg, setToastMsg] = useState(null)

  const officeData = DEPARTMENT_OFFICE_DATA[activeDept] || DEPARTMENT_OFFICE_DATA.RDA

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      fetchTransfers(user?.role === 'admin' ? activeDept : undefined),
      fetchTickets({ tab: 'sla' }).catch(() => null),
    ])
      .then(([trRows, slaRows]) => {
        if (cancelled) return
        setTransfers((Array.isArray(trRows) ? trRows : []).map((r) => mapTransferRow(r, activeDept)))
        if (Array.isArray(slaRows)) {
          setSlaList(
            slaRows.map((t) => ({
              id: t.code || `CF-${1000 + Number(t.id)}`,
              category: t.category,
              location: t.address || t.ward || t.title,
              timeLeft: 'Breached',
            }))
          )
        } else {
          setSlaList(officeData.slaAtRisk)
        }
        setIsLive(true)
      })
      .catch(() => {
        if (cancelled) return
        setTransfers(
          (DEPARTMENT_TRANSFERS[activeDept] || DEPARTMENT_TRANSFERS.RDA).map((tr) => ({
            ...tr,
            isIncoming: tr.direction.startsWith('Incoming'),
          }))
        )
        setSlaList(officeData.slaAtRisk)
        setIsLive(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [activeDept, user?.role, officeData.slaAtRisk])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const handleDecision = async (tr, approve) => {
    if (busyId) return
    if (isLive) {
      setBusyId(tr.id)
      try {
        await decideTransfer(tr.id, { approve })
      } catch (err) {
        showToast(err.message || 'Could not update transfer decision.')
        setBusyId(null)
        return
      } finally {
        setBusyId(null)
      }
    }
    const nextStatus = approve ? 'Approved' : 'Declined'
    setTransfers((prev) =>
      prev.map((row) => (row.id === tr.id ? { ...row, status: nextStatus } : row))
    )
    showToast(
      approve
        ? `Accepted transfer for ${tr.ticketId}. Ticket queued in ${tr.toDept}.`
        : `Declined transfer for ${tr.ticketId}.`
    )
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
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Transfers &amp; SLA escalations
          </h1>
          {isLive && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          )}
        </div>
        <p className="text-sm text-slate-500 mt-1">
          Accept incoming department handoffs, track outgoing transfers, and monitor overdue SLAs.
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
          {loading ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-8 text-center text-sm text-slate-500">
              Loading transfer requests...
            </div>
          ) : visibleTransfers.length === 0 ? (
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
                    tr.isIncoming || !isLive ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === tr.id}
                          onClick={() => handleDecision(tr, false)}
                          className="h-9 px-3.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={busyId === tr.id}
                          onClick={() => handleDecision(tr, true)}
                          className="h-9 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {busyId === tr.id ? 'Updating...' : 'Accept & queue'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-amber-700">
                        Waiting for {tr.toDept} admin decision
                      </span>
                    )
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
              {slaList.length} urgent
            </span>
          </div>
          {slaList.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No overdue SLA tickets right now.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {slaList.map((item) => (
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
          )}
        </div>
      </div>
    </div>
  )
}
