import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_TICKETS } from '../../data/officeTicketsData.js'
import { DEPARTMENT_CREWS_DATA } from '../../data/crewsData.js'

const PRIORITY_COLORS = {
  Critical: '#dc2626',
  Medium: '#d97706',
  Low: '#16a34a',
}

function FitTicketsBounds({ tickets }) {
  const map = useMap()
  useEffect(() => {
    const valid = tickets.filter((t) => t.coords?.lat && t.coords?.lng)
    if (valid.length === 0) return
    map.fitBounds(
      valid.map((t) => [t.coords.lat, t.coords.lng]),
      { padding: [36, 36], maxZoom: 14 }
    )
  }, [map, tickets])
  return null
}

export default function OfficeMapView() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const baseTickets = useMemo(
    () => DEPARTMENT_TICKETS[activeDept] || DEPARTMENT_TICKETS.RDA,
    [activeDept]
  )

  const deptCrews = useMemo(() => {
    const data = DEPARTMENT_CREWS_DATA[activeDept] || DEPARTMENT_CREWS_DATA.RDA
    return data.engineers.map((e) => `Crew ${e.crew}, ${e.name}`)
  }, [activeDept])

  const [tickets, setTickets] = useState(baseTickets)
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(baseTickets[0]?.id || null)
  const [hoveredId, setHoveredId] = useState(null)
  const [assignCrew, setAssignCrew] = useState(() => deptCrews[0] || '')
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    setTickets(baseTickets)
    setSelectedId(baseTickets[0]?.id || null)
  }, [baseTickets])

  useEffect(() => {
    setAssignCrew(deptCrews[0] || '')
  }, [deptCrews])

  const filteredTickets = useMemo(() => {
    if (priorityFilter === 'All') return tickets
    return tickets.filter((t) => t.priority === priorityFilter)
  }, [tickets, priorityFilter])

  const selectedTicket =
    filteredTickets.find((t) => t.id === selectedId) || filteredTickets[0] || null

  const handleQuickAssign = (e) => {
    e.preventDefault()
    if (!selectedTicket) return
    setTickets((prev) =>
      prev.map((t) =>
        t.id === selectedTicket.id
          ? { ...t, status: 'Assigned', assignedCrew: assignCrew }
          : t
      )
    )
    setToastMsg(`Dispatched ${selectedTicket.id} to ${assignCrew}.`)
    setTimeout(() => setToastMsg(null), 3000)
  }

  return (
    <div className="space-y-5">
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
            Live dispatch map
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Geographic view of open and active tickets for your department. Click any pin to dispatch.
          </p>
        </div>

        {/* Priority Filter Pills */}
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs self-start">
          {['All', 'Critical', 'Medium', 'Low'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setPriorityFilter(lvl)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                priorityFilter === lvl
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Main Map + Dispatch Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 shadow-2xs">
          <div className="relative isolate z-0 w-full h-[380px] sm:h-[460px] lg:h-[520px] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100">
            <MapContainer
              center={[6.895, 79.915]}
              zoom={13}
              minZoom={11}
              maxZoom={17}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <FitTicketsBounds tickets={filteredTickets} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {filteredTickets.map((ticket) => {
                if (!ticket.coords) return null
                const color = PRIORITY_COLORS[ticket.priority] || '#0f766e'
                const isActive =
                  selectedId === ticket.id || hoveredId === ticket.id

                return (
                  <Fragment key={ticket.id}>
                    <CircleMarker
                      center={[ticket.coords.lat, ticket.coords.lng]}
                      radius={isActive ? 18 : 13}
                      pathOptions={{
                        stroke: false,
                        fillColor: color,
                        fillOpacity: 0.24,
                        interactive: false,
                      }}
                    />
                    <CircleMarker
                      center={[ticket.coords.lat, ticket.coords.lng]}
                      radius={isActive ? 10 : 8}
                      pathOptions={{
                        color: '#ffffff',
                        weight: 2.5,
                        fillColor: color,
                        fillOpacity: 1,
                      }}
                      eventHandlers={{
                        mouseover: () => setHoveredId(ticket.id),
                        mouseout: () => setHoveredId(null),
                        click: () => setSelectedId(ticket.id),
                      }}
                    />
                  </Fragment>
                )
              })}
            </MapContainer>
          </div>

          <div className="flex flex-wrap items-center gap-5 mt-3 px-1 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" />
              Critical
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
              Medium
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />
              Low
            </span>
          </div>
        </div>

        {/* Right Side: Selected Ticket Dispatch + Queue */}
        <div className="lg:col-span-4 space-y-4">
          {selectedTicket && (
            <form
              onSubmit={handleQuickAssign}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">{selectedTicket.id}</span>
                <span className="text-slate-500">SLA: {selectedTicket.sla}</span>
              </div>
              <h2 className="text-base font-bold text-slate-900 leading-snug">
                {selectedTicket.title}
              </h2>
              <p className="text-xs text-slate-600">{selectedTicket.fullAddress}</p>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-700">
                  {selectedTicket.status}
                </span>
                {selectedTicket.assignedCrew && (
                  <span className="px-2.5 py-0.5 rounded-full font-semibold bg-teal-50 text-[#0f766e]">
                    {selectedTicket.assignedCrew}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quick dispatch crew
                </label>
                <select
                  value={assignCrew}
                  onChange={(e) => setAssignCrew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25"
                >
                  {deptCrews.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 h-9 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                >
                  Dispatch crew
                </button>
                <Link
                  to={`/office/tickets/${selectedTicket.id}`}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center"
                >
                  Details
                </Link>
              </div>
            </form>
          )}

          {/* Compact Ticket List */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              Tickets on map ({filteredTickets.length})
            </h3>
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
              {filteredTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  onMouseEnter={() => setHoveredId(t.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors flex items-center justify-between gap-2 ${
                    selectedId === t.id
                      ? 'bg-teal-50/70 border-teal-200'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.id} · {t.ward}
                    </div>
                  </div>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PRIORITY_COLORS[t.priority] || '#0f766e' }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
