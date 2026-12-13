import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_VERIFICATIONS } from '../../data/officeWorkflowData.js'

const STATUS_BADGE = {
  'Awaiting verification': 'bg-amber-100 text-amber-800',
  Verified: 'bg-emerald-100 text-emerald-700',
  'Rework requested': 'bg-red-100 text-red-700',
}

export default function OfficeVerification() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const [items, setItems] = useState(
    () => DEPARTMENT_VERIFICATIONS[activeDept] || DEPARTMENT_VERIFICATIONS.RDA
  )
  const [filter, setFilter] = useState('Awaiting verification') // 'All' | 'Awaiting verification' | 'Verified'
  const [reworkItem, setReworkItem] = useState(null)
  const [reworkReason, setReworkReason] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    setItems(DEPARTMENT_VERIFICATIONS[activeDept] || DEPARTMENT_VERIFICATIONS.RDA)
  }, [activeDept])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const awaitingCount = items.filter((i) => i.status === 'Awaiting verification').length
  const verifiedCount = items.filter((i) => i.status === 'Verified').length

  const visibleItems =
    filter === 'All' ? items : items.filter((i) => i.status === filter)

  const handleApprove = (id) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'Verified' } : item))
    )
    showToast(`Proof verified for ${id}. Citizen notified of resolution.`)
  }

  const handleConfirmRework = (e) => {
    e.preventDefault()
    if (!reworkItem) return
    const targetId = reworkItem.id
    setItems((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? {
              ...item,
              status: 'Rework requested',
              workNotes: reworkReason.trim()
                ? `${item.workNotes} (Admin note: ${reworkReason.trim()})`
                : item.workNotes,
            }
          : item
      )
    )
    setReworkItem(null)
    setReworkReason('')
    showToast(`Rework requested for ${targetId}. Sent back to field crew.`)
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
            Proof verification
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review before &amp; after photos, GPS stamps, and engineer notes before closing tickets.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800">
            {awaitingCount} awaiting review
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-700">
            {verifiedCount} verified
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
        {['Awaiting verification', 'All', 'Verified'].map((tab) => (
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

      {/* Verification Cards */}
      {visibleItems.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center text-sm text-slate-500">
          No proof submissions in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-slate-900">{item.id}</span>
                    <span>·</span>
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{item.submittedAt}</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.location} ({item.coords}) · {item.engineer} ({item.crew})
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    STATUS_BADGE[item.status] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {item.status}
                </span>
              </div>

              {/* Before / After Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div className="rounded-xl border border-slate-200/80 bg-slate-100 h-40 flex flex-col items-center justify-center text-xs text-slate-600 p-3">
                  <span className="font-bold text-slate-800">Before photo</span>
                  <span className="text-[11px] text-slate-500 mt-1">Citizen report evidence</span>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 h-40 flex flex-col items-center justify-center text-xs text-emerald-900 p-3">
                  <span className="font-bold">After photo (GPS verified)</span>
                  <span className="text-[11px] text-emerald-700 mt-1">{item.coords}</span>
                </div>
              </div>

              {/* Engineer Notes */}
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-xs text-slate-700 space-y-1 mb-4">
                <div>
                  <span className="font-semibold text-slate-900">Materials: </span>
                  {item.materials}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Work notes: </span>
                  {item.workNotes}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/office/tickets/${item.id}`}
                  className="text-xs font-semibold text-[#0f766e] hover:underline"
                >
                  Open full ticket →
                </Link>

                {item.status === 'Awaiting verification' && (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setReworkItem(item)}
                      className="h-9 px-4 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors"
                    >
                      Request rework
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(item.id)}
                      className="h-9 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold shadow-2xs transition-colors"
                    >
                      Approve &amp; verify
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rework Modal */}
      {reworkItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReworkItem(null)}
        >
          <form
            onSubmit={handleConfirmRework}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Request rework for {reworkItem.id}
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Specify what the crew ({reworkItem.crew}) needs to fix before ticket closure.
            </p>
            <textarea
              rows={3}
              required
              value={reworkReason}
              onChange={(e) => setReworkReason(e.target.value)}
              placeholder="e.g., After photo is unclear; please compact edge asphalt and re-upload."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
            <div className="flex gap-2.5 mt-4">
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Send back to crew
              </button>
              <button
                type="button"
                onClick={() => setReworkItem(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
