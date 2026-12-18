import { useEffect, useState, useMemo } from 'react'
import { useParams, Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { findOfficeTicketById } from '../../data/officeTicketsData.js'
import { DEPARTMENT_CREWS_DATA } from '../../data/crewsData.js'
import { DEPARTMENTS } from '../../data/departments.js'
import LocationPinMap from '../../components/LocationPinMap.jsx'
import TicketComments from '../../components/TicketComments.jsx'
import { assignTicket, fetchTicketById, transferTicket } from '../../api/tickets.js'
import { fetchCrews } from '../../api/crews.js'
import { assetUrl } from '../../api/client.js'

function formatEventTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-LK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const EVENT_DOT_COLOR = {
  created: '#0f766e',
  assigned: '#2563eb',
  status: '#d97706',
  proof: '#7c3aed',
  resolved: '#16a34a',
  'proof-rejected': '#dc2626',
  transfer: '#ea580c',
  escalation: '#dc2626',
  duplicate: '#64748b',
}

function mapApiTicketDetail(row) {
  const lat = Number(row.lat ?? 6.8905)
  const lng = Number(row.lng ?? 79.9183)
  const photos = Array.isArray(row.photos) ? row.photos : []
  const primaryPhoto = assetUrl(row.photo || photos[0]?.url)
  const timeline = (Array.isArray(row.timeline) ? row.timeline : []).map((e) => ({
    id: e.id,
    dotColor: EVENT_DOT_COLOR[e.type] || '#0f766e',
    title: `${e.title}${e.created_at ? ` · ${formatEventTime(e.created_at)}` : ''}`,
    subtext: [e.note, e.actor ? `by ${e.actor}` : ''].filter(Boolean).join(' — ') || e.type,
  }))
  const sev = row.severity_score ?? 5

  return {
    id: row.code || `CF-${1000 + Number(row.id)}`,
    numericId: row.id,
    title: row.title,
    description: row.description || '',
    category: row.category,
    priority: row.priority || 'Medium',
    status: row.status || 'Pending',
    reportedBy: row.reported_by_name || 'Citizen',
    reportedFull: `Reported ${formatEventTime(row.created_at)} by ${row.reported_by_name || 'Citizen'}`,
    photoUrl: primaryPhoto,
    photosCount: photos.length || (primaryPhoto ? 1 : 0),
    photos: photos.map((p) => ({ ...p, url: assetUrl(p.url) })),
    proofs: (Array.isArray(row.proofs) ? row.proofs : []).map((p) => ({
      ...p,
      photo_url: assetUrl(p.photo_url),
    })),
    comments: Array.isArray(row.comments) ? row.comments : [],
    coords: { lat, lng },
    fullAddress: row.address || row.ward || row.office || 'Western Province',
    coordsText: `${lat.toFixed(4)} N, ${lng.toFixed(4)} E`,
    aiAnalysis: {
      detected: row.ai_detected || row.category,
      confidence: row.ai_confidence != null ? `${Math.round(Number(row.ai_confidence))}%` : 'Fallback',
      severity: `${sev} / 10`,
      severityScore: sev,
      duplicatesMerged: `${row.duplicates_merged ?? 0} report${row.duplicates_merged === 1 ? '' : 's'}`,
    },
    timeline:
      timeline.length > 0
        ? timeline
        : [
            {
              id: 'created-fallback',
              dotColor: '#0f766e',
              title: `Ticket created · ${formatEventTime(row.created_at)}`,
              subtext: `Routed to ${row.office || row.department_id}`,
            },
          ],
  }
}

export default function TicketDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  // Retrieve base ticket record
  const initialTicket = useMemo(() => {
    return findOfficeTicketById(id, activeDept)
  }, [id, activeDept])

  const fallbackCrews = useMemo(() => {
    const data = DEPARTMENT_CREWS_DATA[activeDept] || DEPARTMENT_CREWS_DATA.RDA
    return data.engineers.map((e) => ({
      value: `Crew ${e.crew}, ${e.name} (${e.status})`,
      label: `Crew ${e.crew}, ${e.name} (${e.status})`,
      engineerId: null,
      crewId: null,
    }))
  }, [activeDept])

  const [deptCrews, setDeptCrews] = useState(fallbackCrews)
  const [dispatching, setDispatching] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchCrews(user?.role === 'admin' ? activeDept : undefined)
      .then((rows) => {
        if (cancelled) return
        const list = []
        for (const c of Array.isArray(rows) ? rows : []) {
          for (const eng of c.engineers || []) {
            const label = `Crew ${c.code}, ${eng.name} (${eng.status})`
            list.push({ value: eng.id, label, engineerId: eng.id, crewId: c.id })
          }
        }
        setDeptCrews(list.length > 0 ? list : fallbackCrews)
      })
      .catch(() => {
        if (!cancelled) setDeptCrews(fallbackCrews)
      })
    return () => { cancelled = true }
  }, [fallbackCrews, activeDept, user?.role])

  const transferTargets = useMemo(() => {
    return DEPARTMENTS.filter((d) => d.id !== activeDept).map((d) => ({
      id: d.id,
      label: d.office,
    }))
  }, [activeDept])

  const [ticket, setTicket] = useState(initialTicket)
  const [loadingTicket, setLoadingTicket] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [selectedCrew, setSelectedCrew] = useState(() => fallbackCrews[0]?.value || '')
  const [transferDept, setTransferDept] = useState(() => transferTargets[0]?.id || 'NWSDB')
  const [transferReason, setTransferReason] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)

  // Priority change modal
  const [priorityModalOpen, setPriorityModalOpen] = useState(false)
  const [tempPriority, setTempPriority] = useState(initialTicket.priority)

  // Interactive timeline state
  const [timeline, setTimeline] = useState(() => initialTicket.timeline || [])

  // Fetch live ticket detail from GET /api/tickets/:id (fallback to mock if offline / mock id)
  useEffect(() => {
    let cancelled = false
    setLoadingTicket(true)
    fetchTicketById(id)
      .then((data) => {
        if (cancelled) return
        const mapped = mapApiTicketDetail(data)
        setTicket(mapped)
        setTempPriority(mapped.priority)
        setTimeline(mapped.timeline)
        setIsLive(true)
      })
      .catch(() => {
        if (cancelled) return
        setTicket(initialTicket)
        setTempPriority(initialTicket.priority)
        setTimeline(initialTicket.timeline || [])
        setIsLive(false)
      })
      .finally(() => {
        if (!cancelled) setLoadingTicket(false)
      })
    return () => { cancelled = true }
  }, [id, initialTicket])

  useEffect(() => {
    setSelectedCrew(deptCrews[0]?.value || '')
    setTransferDept(transferTargets[0]?.id || 'NWSDB')
  }, [deptCrews, transferTargets])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  // Handle Dispatch to Crew (PATCH /api/tickets/:id/assign)
  const handleDispatch = async () => {
    const chosen = deptCrews.find((c) => c.value === selectedCrew) || deptCrews[0]
    if (!chosen) return
    const displayName = chosen.label.split('(')[0].trim()

    if (isLive && chosen.engineerId) {
      setDispatching(true)
      try {
        await assignTicket(ticket.numericId ?? ticket.id, {
          engineerId: chosen.engineerId,
          crewId: chosen.crewId,
        })
        const refreshed = await fetchTicketById(ticket.numericId ?? ticket.id)
        const mapped = mapApiTicketDetail(refreshed)
        setTicket(mapped)
        setTimeline(mapped.timeline)
        showToast(`Ticket ${mapped.id} dispatched to ${displayName}`)
      } catch (err) {
        showToast(err.message || 'Could not assign ticket.')
      } finally {
        setDispatching(false)
      }
      return
    }

    setTicket((prev) => ({
      ...prev,
      status: 'Assigned',
      assignedCrew: chosen.label,
    }))

    const newEntry = {
      id: Date.now(),
      dotColor: '#0f766e',
      title: `Assigned to ${displayName} · Just now`,
      subtext: 'Dispatch order sent to field engineer',
    }

    setTimeline((prev) => [newEntry, ...prev])
    showToast(`Ticket ${ticket.id} dispatched to ${displayName}`)
  }

  // Handle Priority Change
  const handleSavePriority = () => {
    setTicket((prev) => ({
      ...prev,
      priority: tempPriority,
    }))
    setPriorityModalOpen(false)

    const newEntry = {
      id: Date.now(),
      dotColor: tempPriority === 'Critical' ? '#dc2626' : tempPriority === 'Medium' ? '#d97706' : '#16a34a',
      title: `Priority changed to ${tempPriority} · Just now`,
      subtext: `Updated by office admin`,
    }

    setTimeline((prev) => [newEntry, ...prev])
    showToast(`Priority updated to ${tempPriority}`)
  }

  // Handle Transfer Ticket (POST /api/tickets/:id/transfer)
  const handleTransfer = async (e) => {
    e.preventDefault()
    if (transferring) return
    const targetObj = transferTargets.find((t) => t.id === transferDept) || transferTargets[0]
    const targetLabel = targetObj?.label || transferDept

    if (isLive) {
      setTransferring(true)
      try {
        await transferTicket(ticket.numericId ?? ticket.id, {
          toDept: transferDept,
          reason: transferReason.trim() || undefined,
        })
        const refreshed = await fetchTicketById(ticket.numericId ?? ticket.id)
        const mapped = mapApiTicketDetail(refreshed)
        setTicket(mapped)
        setTimeline(mapped.timeline)
        setTransferReason('')
        showToast(`Transfer request sent to ${targetLabel}`)
      } catch (err) {
        showToast(err.message || 'Could not request transfer.')
      } finally {
        setTransferring(false)
      }
      return
    }

    setTicket((prev) => ({
      ...prev,
      status: 'Transferred',
    }))

    const newEntry = {
      id: Date.now(),
      dotColor: '#d97706',
      title: `Transferred to ${targetLabel} · Just now`,
      subtext: transferReason ? `Reason: ${transferReason}` : 'Transferred to external authority',
    }

    setTimeline((prev) => [newEntry, ...prev])
    showToast(`Ticket ${ticket.id} transferred to ${targetLabel}`)
  }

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

      {/* Back to Tickets Link */}
      <div>
        <Link
          to="/office/tickets"
          className="text-[#0f766e] font-semibold text-xs sm:text-sm hover:underline inline-flex items-center gap-1.5"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back to tickets
        </Link>
      </div>

      {/* Top Header: Metadata, Title, and Status Badges */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            {ticket.id} · {ticket.reportedFull || `Reported ${ticket.reported} by ${ticket.reportedBy || 'Citizen'}`}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            {ticket.title || 'Pothole on Pannipitiya Rd'}
          </h1>
        </div>

        {/* Status Badges */}
        <div className="flex items-center gap-2 shrink-0">
          {isLive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          )}
          {loadingTicket && (
            <span className="text-xs text-slate-400">Loading...</span>
          )}
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              ticket.priority === 'Critical'
                ? 'bg-rose-100 text-rose-700'
                : ticket.priority === 'High'
                ? 'bg-orange-100 text-orange-800'
                : ticket.priority === 'Medium'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {ticket.priority}
          </span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              ticket.status === 'Pending'
                ? 'bg-slate-100 text-slate-700'
                : ticket.status === 'In progress'
                ? 'bg-amber-100 text-amber-800'
                : ticket.status === 'Assigned'
                ? 'bg-blue-100 text-blue-700'
                : ticket.status === 'Awaiting verification'
                ? 'bg-purple-100 text-purple-700'
                : ticket.status === 'Transferred'
                ? 'bg-orange-100 text-orange-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {ticket.status}
          </span>
        </div>
      </div>

      {/* Main Two-Column Grid matching mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Photo, AI Analysis, Location) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Card 1: Citizen Photo & AI Analysis */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Left: Citizen Photo */}
              <div>
                {ticket.photoUrl ? (
                  <img
                    src={ticket.photoUrl}
                    alt={ticket.title}
                    className="w-full h-48 sm:h-56 object-cover rounded-xl bg-slate-200"
                  />
                ) : (
                  <div className="w-full h-48 sm:h-56 bg-slate-200/90 rounded-xl flex items-center justify-center text-slate-600 text-xs sm:text-sm font-medium">
                    Citizen photo ({ticket.photosCount || 0} attached)
                  </div>
                )}
              </div>

              {/* Right: AI Analysis */}
              <div className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  AI analysis
                </h2>

                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Detected</span>
                    <span className="font-bold text-slate-900">
                      {ticket.aiAnalysis?.detected || ticket.category}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Confidence</span>
                    <span className="font-bold text-slate-900">
                      {ticket.aiAnalysis?.confidence || '92%'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Severity</span>
                    <span className="font-bold text-slate-900">
                      {ticket.aiAnalysis?.severity || '8 / 10'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Duplicates merged</span>
                    <span className="font-bold text-slate-900">
                      {ticket.aiAnalysis?.duplicatesMerged || '3 reports'}
                    </span>
                  </div>
                </div>

                {/* Severity Bar (Red progress line matching mockup) */}
                <div className="pt-2">
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[#dc2626] h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${((ticket.aiAnalysis?.severityScore || 8) / 10) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Location */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-3">
              Location
            </h2>

            {/* Live Leaflet Location Pin Map */}
            <LocationPinMap
              lat={ticket.coords?.lat || 6.8905}
              lng={ticket.coords?.lng || 79.9183}
              color={
                ticket.priority === 'Critical'
                  ? '#dc2626'
                  : ticket.priority === 'Medium'
                  ? '#d97706'
                  : '#16a34a'
              }
              className="h-[190px] sm:h-[210px]"
            />

            {/* Address & Coordinates */}
            <p className="text-xs sm:text-sm text-slate-600 font-medium mt-3">
              {ticket.fullAddress || 'Pannipitiya Rd, Sri Jayawardenepura Kotte'} · {ticket.coordsText || '6.8905 N, 79.9183 E'}
            </p>
          </div>

          {/* Card 3: Comments */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <TicketComments
              ticketId={ticket.numericId ?? ticket.id}
              initialComments={ticket.comments || []}
              onCommentAdded={(c) =>
                setTicket((prev) => ({ ...prev, comments: [...(prev.comments || []), c] }))
              }
            />
          </div>
        </div>

        {/* Right Column (Assign to crew, Transfer, Timeline) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Card 1: Assign to crew */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-3">
              Assign to crew
            </h2>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Crew or engineer
                </label>
                <select
                  value={selectedCrew}
                  onChange={(e) => setSelectedCrew(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer shadow-2xs"
                >
                  {deptCrews.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Buttons: Dispatch & Change priority */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={dispatching}
                  onClick={handleDispatch}
                  className="flex-1 py-2.5 px-5 bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs text-center cursor-pointer"
                >
                  {dispatching ? 'Dispatching...' : 'Dispatch'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTempPriority(ticket.priority)
                    setPriorityModalOpen(true)
                  }}
                  className="py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition shadow-2xs cursor-pointer"
                >
                  Change priority
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Wrong department? Transfer */}
          <div className="bg-[#fffbeb]/50 border border-[#fde68a] rounded-2xl p-5 sm:p-6 shadow-2xs">
            <h2 className="text-sm sm:text-base font-bold text-[#92400e] mb-3">
              Wrong department? Transfer
            </h2>

            <form onSubmit={handleTransfer} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[#92400e] block mb-1.5">
                  Transfer to
                </label>
                <select
                  value={transferDept}
                  onChange={(e) => setTransferDept(e.target.value)}
                  className="w-full border border-amber-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer shadow-2xs"
                >
                  {transferTargets.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#92400e] block mb-1.5">
                  Reason
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="For example: this is a water pipe issue"
                  className="w-full border border-amber-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 shadow-2xs"
                />
              </div>

              <button
                type="submit"
                disabled={transferring}
                className="w-full py-2.5 px-4 bg-[#92400e] hover:bg-[#78350f] disabled:opacity-60 text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs cursor-pointer mt-1"
              >
                {transferring ? 'Requesting transfer...' : 'Transfer ticket'}
              </button>
            </form>
          </div>

          {/* Card 3: Timeline */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-4">
              Timeline
            </h2>

            <div className="space-y-4">
              {timeline.map((item) => (
                <div key={item.id} className="flex items-start gap-3">
                  <span
                    className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: item.dotColor }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.subtext}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Change Priority Modal */}
      {priorityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Change Ticket Priority
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Update the urgency level for ticket {ticket.id}.
            </p>

            <div className="space-y-2 mb-5">
              {['Critical', 'Medium', 'Low'].map((p) => (
                <label
                  key={p}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                    tempPriority === p
                      ? 'border-[#0f766e] bg-teal-50/50 text-[#0f766e] font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="priority"
                      value={p}
                      checked={tempPriority === p}
                      onChange={() => setTempPriority(p)}
                      className="text-[#0f766e] focus:ring-[#0f766e]"
                    />
                    <span className="text-xs font-semibold">{p}</span>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      p === 'Critical'
                        ? 'bg-[#dc2626]'
                        : p === 'Medium'
                        ? 'bg-[#d97706]'
                        : 'bg-[#16a34a]'
                    }`}
                  />
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPriorityModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePriority}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl transition shadow-xs"
              >
                Update Priority
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
