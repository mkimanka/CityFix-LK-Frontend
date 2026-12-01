import { useState, useMemo } from 'react'
import { useParams, Link, useNavigate, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { findOfficeTicketById } from '../../data/officeTicketsData.js'

export default function TicketDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  // Retrieve base ticket record
  const initialTicket = useMemo(() => {
    return findOfficeTicketById(id, activeDept)
  }, [id, activeDept])

  const [ticket, setTicket] = useState(initialTicket)
  const [selectedCrew, setSelectedCrew] = useState('Crew R-14, Sunil Perera (Available)')
  const [transferDept, setTransferDept] = useState('NWSDB Colombo Region')
  const [transferReason, setTransferReason] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  // Priority change modal
  const [priorityModalOpen, setPriorityModalOpen] = useState(false)
  const [tempPriority, setTempPriority] = useState(ticket.priority)

  // Interactive timeline state
  const [timeline, setTimeline] = useState(() => ticket.timeline || [
    {
      id: 1,
      dotColor: '#0f766e',
      title: 'Pending · 3 Nov, 08:14',
      subtext: 'Received, AI detected a pothole',
    },
    {
      id: 2,
      dotColor: '#d97706',
      title: 'Transferred from Kotte MC to RDA · 3 Nov, 09:40',
      subtext: 'Reason: road issue, not municipal',
    },
  ])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  // Handle Dispatch to Crew
  const handleDispatch = () => {
    setTicket((prev) => ({
      ...prev,
      status: 'Assigned',
      assignedCrew: selectedCrew,
    }))

    const newEntry = {
      id: Date.now(),
      dotColor: '#0f766e',
      title: `Assigned to ${selectedCrew.split('(')[0].trim()} · Just now`,
      subtext: 'Dispatch order sent to field engineer',
    }

    setTimeline((prev) => [newEntry, ...prev])
    showToast(`Ticket ${ticket.id} dispatched to ${selectedCrew.split('(')[0].trim()}`)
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

  // Handle Transfer Ticket
  const handleTransfer = (e) => {
    e.preventDefault()
    setTicket((prev) => ({
      ...prev,
      status: 'Transferred',
    }))

    const newEntry = {
      id: Date.now(),
      dotColor: '#d97706',
      title: `Transferred to ${transferDept} · Just now`,
      subtext: transferReason ? `Reason: ${transferReason}` : 'Transferred to external authority',
    }

    setTimeline((prev) => [newEntry, ...prev])
    showToast(`Ticket ${ticket.id} transferred to ${transferDept}`)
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
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              ticket.priority === 'Critical'
                ? 'bg-rose-100 text-rose-700'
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
                <div className="w-full h-48 sm:h-56 bg-slate-200/90 rounded-xl flex items-center justify-center text-slate-600 text-xs sm:text-sm font-medium">
                  Citizen photo ({ticket.photosCount || 2} attached)
                </div>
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

            {/* 3x3 Stylized City Street Grid matching mockup */}
            <div className="relative w-full h-[180px] sm:h-[195px] rounded-xl overflow-hidden bg-white select-none border border-slate-100 p-2">
              <svg
                viewBox="0 0 340 180"
                className="w-full h-full"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Map location of ticket"
              >
                {/* Background Roads (white corridors) */}
                <rect width="340" height="180" fill="#ffffff" />

                {/* City Blocks (3 rows x 3 columns) */}
                <g fill="#e8edf2">
                  {/* Row 1 */}
                  <rect x="10" y="8" width="95" height="42" rx="4" />
                  <rect x="115" y="8" width="105" height="42" rx="4" />
                  <rect x="230" y="8" width="100" height="42" rx="4" />

                  {/* Row 2 */}
                  <rect x="10" y="58" width="95" height="42" rx="4" />
                  <rect x="115" y="58" width="105" height="42" rx="4" />
                  <rect x="230" y="58" width="100" height="42" rx="4" />

                  {/* Row 3 */}
                  <rect x="10" y="108" width="95" height="42" rx="4" />
                  <rect x="115" y="108" width="105" height="42" rx="4" />
                  <rect x="230" y="108" width="100" height="42" rx="4" />
                </g>

                {/* Red Pin placed on the right-center street intersection */}
                <circle cx="224" cy="74" r="14" fill="#dc2626" fillOpacity="0.2" />
                <circle cx="224" cy="74" r="8" fill="#dc2626" />
                <circle cx="224" cy="74" r="3" fill="#ffffff" />
              </svg>
            </div>

            {/* Address & Coordinates */}
            <p className="text-xs sm:text-sm text-slate-600 font-medium mt-3">
              {ticket.fullAddress || 'Pannipitiya Rd, Sri Jayawardenepura Kotte'} · {ticket.coordsText || '6.8905 N, 79.9183 E'}
            </p>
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
                  <option value="Crew R-14, Sunil Perera (Available)">
                    Crew R-14, Sunil Perera (Available)
                  </option>
                  <option value="Crew A, Kotte (Available · 4 active tasks)">
                    Crew A, Kotte (Available · 4 active tasks)
                  </option>
                  <option value="Crew B, Kaduwela (Available · 3 active tasks)">
                    Crew B, Kaduwela (Available · 3 active tasks)
                  </option>
                  <option value="Crew C, Maharagama (Busy · 6 active tasks)">
                    Crew C, Maharagama (Busy · 6 active tasks)
                  </option>
                  <option value="Crew D, Nugegoda (Available · 2 active tasks)">
                    Crew D, Nugegoda (Available · 2 active tasks)
                  </option>
                </select>
              </div>

              {/* Action Buttons: Dispatch & Change priority */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDispatch}
                  className="flex-1 py-2.5 px-5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs text-center cursor-pointer"
                >
                  Dispatch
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
                  <option value="NWSDB Colombo Region">NWSDB Colombo Region</option>
                  <option value="CEB Colombo South">CEB Colombo South</option>
                  <option value="Colombo Municipal Council">Colombo Municipal Council</option>
                  <option value="Kotte Municipal Council">Kotte Municipal Council</option>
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
                className="w-full py-2.5 px-4 bg-[#92400e] hover:bg-[#78350f] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs cursor-pointer mt-1"
              >
                Transfer ticket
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
