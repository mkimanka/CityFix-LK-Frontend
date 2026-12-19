import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useSocketEvent } from '../../context/SocketContext.jsx'
import { DEPARTMENT_VERIFICATIONS } from '../../data/officeWorkflowData.js'
import { fetchTicketById, fetchTickets, verifyTicket } from '../../api/tickets.js'
import { assetUrl } from '../../api/client.js'

const STATUS_BADGE = {
  'Awaiting verification': 'bg-amber-100 text-amber-800',
  Verified: 'bg-emerald-100 text-emerald-700',
  'Rework requested': 'bg-red-100 text-red-700',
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

function mapVerificationItem(detail) {
  const proofs = Array.isArray(detail.proofs) ? detail.proofs : []
  const latestProof = proofs[proofs.length - 1]
  const photos = Array.isArray(detail.photos) ? detail.photos : []
  const beforePhoto = assetUrl(
    detail.photo || photos.find((p) => p.kind === 'report' || p.kind === 'before')?.url
  )
  const afterPhoto = assetUrl(
    latestProof?.photo_url || photos.find((p) => p.kind === 'after')?.url
  )
  const status =
    detail.status === 'Resolved'
      ? 'Verified'
      : detail.status === 'Awaiting verification'
        ? 'Awaiting verification'
        : 'Rework requested'

  return {
    id: detail.code || `CF-${1000 + Number(detail.id)}`,
    numericId: detail.id,
    title: detail.title,
    category: detail.category,
    submittedAt: formatTime(latestProof?.created_at || detail.resolved_at || detail.created_at),
    location: detail.address || detail.ward || 'Western Province',
    coords: `${Number(detail.lat).toFixed(4)} N, ${Number(detail.lng).toFixed(4)} E`,
    engineer: latestProof?.engineer || detail.engineer_name || 'Field engineer',
    crew: detail.crew_code ? `Crew ${detail.crew_code}` : detail.department_id,
    status,
    gpsOk: latestProof ? Boolean(latestProof.gps_ok) : true,
    beforePhotoUrl: beforePhoto,
    afterPhotoUrl: afterPhoto,
    materials: detail.office || detail.department_id,
    workNotes: latestProof?.notes || detail.description || 'Completion proof submitted.',
  }
}

export default function OfficeVerification() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [filter, setFilter] = useState('Awaiting verification') // 'All' | 'Awaiting verification' | 'Verified'
  const [reworkItem, setReworkItem] = useState(null)
  const [reworkReason, setReworkReason] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  const loadVerifications = useCallback((silent = false) => {
    if (!silent) setLoading(true)
    fetchTickets()
      .then(async (rows) => {
        const candidates = (Array.isArray(rows) ? rows : []).filter(
          (r) => r.status === 'Awaiting verification' || r.status === 'Resolved'
        )
        const details = await Promise.all(
          candidates.map((r) => fetchTicketById(r.id).catch(() => r))
        )
        setItems(details.map(mapVerificationItem))
        setIsLive(true)
      })
      .catch(() => {
        if (!silent) {
          setItems(DEPARTMENT_VERIFICATIONS[activeDept] || DEPARTMENT_VERIFICATIONS.RDA)
          setIsLive(false)
        }
      })
      .finally(() => {
        if (!silent) setLoading(false)
      })
  }, [activeDept])

  useEffect(() => {
    loadVerifications(false)
  }, [loadVerifications])

  // WS-3: live verification queue updates when engineer submits proof or status changes
  useSocketEvent('ticket:updated', () => loadVerifications(true))

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const awaitingCount = items.filter((i) => i.status === 'Awaiting verification').length
  const verifiedCount = items.filter((i) => i.status === 'Verified').length

  const visibleItems =
    filter === 'All' ? items : items.filter((i) => i.status === filter)

  const handleApprove = async (item) => {
    if (busyId) return
    if (isLive) {
      setBusyId(item.id)
      try {
        await verifyTicket(item.numericId ?? item.id, { approve: true })
      } catch (err) {
        showToast(err.message || 'Could not verify proof.')
        setBusyId(null)
        return
      } finally {
        setBusyId(null)
      }
    }
    setItems((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, status: 'Verified' } : row))
    )
    showToast(`Proof verified for ${item.id}. Ticket resolved & citizen notified.`)
  }

  const handleConfirmRework = async (e) => {
    e.preventDefault()
    if (!reworkItem || !reworkReason.trim() || busyId) return
    const target = reworkItem
    const reason = reworkReason.trim()

    if (isLive) {
      setBusyId(target.id)
      try {
        await verifyTicket(target.numericId ?? target.id, { approve: false, reason })
      } catch (err) {
        showToast(err.message || 'Could not reject proof.')
        setBusyId(null)
        return
      } finally {
        setBusyId(null)
      }
    }

    setItems((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              status: 'Rework requested',
              workNotes: `${item.workNotes} (Admin note: ${reason})`,
            }
          : item
      )
    )
    setReworkItem(null)
    setReworkReason('')
    showToast(`Rework requested for ${target.id}. Sent back to field crew.`)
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
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Proof verification
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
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
      {loading ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center text-sm text-slate-500">
          Loading proof submissions...
        </div>
      ) : visibleItems.length === 0 ? (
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
                {item.beforePhotoUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200/80 h-44 bg-slate-100">
                    <img
                      src={item.beforePhotoUrl}
                      alt="Before report"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 bg-slate-900/75 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-md">
                      Before photo
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-100 h-44 flex flex-col items-center justify-center text-xs text-slate-600 p-3">
                    <span className="font-bold text-slate-800">Before photo</span>
                    <span className="text-[11px] text-slate-500 mt-1">Citizen report evidence</span>
                  </div>
                )}

                {item.afterPhotoUrl ? (
                  <div
                    className={`relative rounded-xl overflow-hidden border h-44 bg-slate-100 ${
                      item.gpsOk ? 'border-emerald-300' : 'border-amber-300'
                    }`}
                  >
                    <img
                      src={item.afterPhotoUrl}
                      alt="After completion proof"
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-2 left-2 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${
                        item.gpsOk ? 'bg-emerald-700/90' : 'bg-amber-700/90'
                      }`}
                    >
                      {item.gpsOk ? 'After photo · GPS verified' : 'After photo · GPS >100 m'}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 h-44 flex flex-col items-center justify-center text-xs text-emerald-900 p-3">
                    <span className="font-bold">
                      {item.gpsOk ? 'After photo (GPS verified)' : 'After photo (GPS flagged)'}
                    </span>
                    <span className="text-[11px] text-emerald-700 mt-1">{item.coords}</span>
                  </div>
                )}
              </div>

              {/* Engineer Notes */}
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-xs text-slate-700 space-y-1 mb-4">
                <div>
                  <span className="font-semibold text-slate-900">Office / Materials: </span>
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
                      disabled={busyId === item.id}
                      onClick={() => setReworkItem(item)}
                      className="h-9 px-4 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Request rework
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleApprove(item)}
                      className="h-9 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      {busyId === item.id ? 'Verifying...' : 'Approve & verify'}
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
                disabled={busyId === reworkItem.id}
                className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {busyId === reworkItem.id ? 'Sending...' : 'Send back to crew'}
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
