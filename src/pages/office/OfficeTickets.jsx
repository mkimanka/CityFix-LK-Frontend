import { useEffect, useState, useMemo } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_TICKETS } from '../../data/officeTicketsData.js'
import { DEPARTMENT_CREWS_DATA } from '../../data/crewsData.js'

function normalizeTabParam(param) {
  if (param === 'sla_risk' || param === 'sla_breached') return 'sla_breached'
  if (param === 'verification') return 'verification'
  return 'all'
}

export default function OfficeTickets() {
  const { user } = useAuth()
  const nav = useNavigate()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'
  const [searchParams, setSearchParams] = useSearchParams()

  const allDeptTickets = useMemo(() => {
    return DEPARTMENT_TICKETS[activeDept] || DEPARTMENT_TICKETS.RDA
  }, [activeDept])

  const deptCrews = useMemo(() => {
    const data = DEPARTMENT_CREWS_DATA[activeDept] || DEPARTMENT_CREWS_DATA.RDA
    return data.engineers.map((e) => ({
      value: `Crew ${e.crew}, ${e.name}`,
      label: `Crew ${e.crew} · ${e.name} (${e.status} · ${e.tasks} tasks)`,
    }))
  }, [activeDept])

  const searchQuery = (searchParams.get('q') || '').trim()

  const [tickets, setTickets] = useState(allDeptTickets)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [activeTab, setActiveTab] = useState(() => normalizeTabParam(searchParams.get('filter')))

  // Reset tickets & crew option when switching departments
  useEffect(() => {
    setTickets(allDeptTickets)
    setSelectedIds(new Set())
    setCurrentPage(1)
  }, [allDeptTickets])

  // Sync tab if navigated via dashboard links (?filter=sla_risk)
  useEffect(() => {
    const paramFilter = searchParams.get('filter')
    if (paramFilter) {
      setActiveTab(normalizeTabParam(paramFilter))
      setCurrentPage(1)
    }
  }, [searchParams])

  // Dropdown filter states
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [wardFilter, setWardFilter] = useState('all')
  const [timeFilter, setTimeFilter] = useState('7d')

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 7

  // Assign modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [selectedCrew, setSelectedCrew] = useState(() => deptCrews[0]?.value || 'Crew A, Kotte')
  const [assignNotes, setAssignNotes] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    setSelectedCrew(deptCrews[0]?.value || 'Crew A, Kotte')
  }, [deptCrews])

  // Ticket quick view modal state
  const [viewTicket, setViewTicket] = useState(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const slaUrgentCount = useMemo(() => tickets.filter((t) => t.slaUrgent).length, [tickets])
  const verificationCount = useMemo(
    () => tickets.filter((t) => t.status === 'Resolved').length,
    [tickets]
  )

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return tickets.filter((t) => {
      // Top search query (?q=)
      if (q) {
        const haystack = [
          t.id,
          t.title,
          t.category,
          t.location,
          t.ward,
          t.reportedBy,
          t.assignedCrew,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      // Tab filter
      if (activeTab === 'sla_breached' && !t.slaUrgent) return false
      if (activeTab === 'verification' && t.status !== 'Resolved') return false

      // Category filter
      if (categoryFilter !== 'all' && t.category.toLowerCase() !== categoryFilter.toLowerCase()) return false

      // Priority filter
      if (priorityFilter !== 'all' && t.priority.toLowerCase() !== priorityFilter.toLowerCase()) return false

      // Status filter
      if (statusFilter !== 'all' && t.status.toLowerCase() !== statusFilter.toLowerCase()) return false

      // Ward filter
      if (wardFilter !== 'all' && t.ward.toLowerCase() !== wardFilter.toLowerCase()) return false

      return true
    })
  }, [tickets, searchQuery, activeTab, categoryFilter, priorityFilter, statusFilter, wardFilter])

  // Paginated records
  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredTickets.slice(start, start + pageSize)
  }, [filteredTickets, currentPage])

  // Select all on current page toggle
  const allCurrentPageSelected =
    paginatedTickets.length > 0 && paginatedTickets.every((t) => selectedIds.has(t.id))

  const toggleSelectAll = () => {
    if (allCurrentPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        paginatedTickets.forEach((t) => next.delete(t.id))
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        paginatedTickets.forEach((t) => next.add(t.id))
        return next
      })
    }
  }

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleConfirmAssign = (e) => {
    e.preventDefault()
    const count = selectedIds.size
    setTickets((prev) =>
      prev.map((t) =>
        selectedIds.has(t.id) ? { ...t, status: 'Assigned', assignedCrew: selectedCrew } : t
      )
    )
    setSelectedIds(new Set())
    setAssignModalOpen(false)
    showToast(`Assigned ${count} ticket${count > 1 ? 's' : ''} to ${selectedCrew} successfully.`)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header: Title, Subtitle, and Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Tickets
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tickets.length} ticket{tickets.length === 1 ? '' : 's'} in {activeDept} · {slaUrgentCount} SLA urgent
          </p>
        </div>

        {/* Action Button: "Assign selected (X)" */}
        <button
          type="button"
          disabled={selectedIds.size === 0}
          onClick={() => setAssignModalOpen(true)}
          className={`px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white transition-all shadow-xs flex items-center gap-2 ${
            selectedIds.size > 0
              ? 'bg-[#0f766e] hover:bg-[#115e59] cursor-pointer'
              : 'bg-slate-300 cursor-not-allowed text-slate-500'
          }`}
        >
          Assign selected ({selectedIds.size})
        </button>
      </div>

      {/* Active Search Query Chip */}
      {searchQuery && (
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-[#0f766e] font-semibold">
            <span>Search: &quot;{searchQuery}&quot; ({filteredTickets.length} found)</span>
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams)
                next.delete('q')
                setSearchParams(next)
              }}
              className="hover:text-slate-900 font-bold"
              aria-label="Clear search"
            >
              ×
            </button>
          </span>
        </div>
      )}

      {/* Primary Filter Tabs */}
      <div>
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('all')
              setCurrentPage(1)
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'all'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            All tickets ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('sla_breached')
              setCurrentPage(1)
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'sla_breached'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            SLA breached ({slaUrgentCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('verification')
              setCurrentPage(1)
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'verification'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            Verification ({verificationCount})
          </button>
        </div>
      </div>

      {/* Secondary Filter Dropdowns matching mockup */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Categories */}
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
        >
          <option value="all">All categories</option>
          <option value="pothole">Pothole</option>
          <option value="road damage">Road damage</option>
          <option value="water leak">Water leak</option>
          <option value="broken streetlight">Broken streetlight</option>
          <option value="garbage dump">Garbage dump</option>
        </select>

        {/* Priorities */}
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
        >
          <option value="all">All priorities</option>
          <option value="critical">Critical</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {/* Statuses */}
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="in progress">In progress</option>
          <option value="assigned">Assigned</option>
          <option value="resolved">Resolved</option>
        </select>

        {/* Wards */}
        <select
          value={wardFilter}
          onChange={(e) => {
            setWardFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
        >
          <option value="all">All wards</option>
          <option value="kotte">Kotte</option>
          <option value="malabe">Malabe</option>
          <option value="nawala">Nawala</option>
          <option value="battaramulla">Battaramulla</option>
          <option value="nugegoda">Nugegoda</option>
        </select>

        {/* Timeframe */}
        <select
          value={timeFilter}
          onChange={(e) => setTimeFilter(e.target.value)}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-xl px-3.5 py-2 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
        >
          <option value="7d">Last 7 days</option>
          <option value="today">Today</option>
          <option value="30d">Last 30 days</option>
          <option value="all">All time</option>
        </select>
      </div>

      {/* Tickets Table Card matching mockup */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/50 text-slate-600 font-semibold">
                {/* Select All Checkbox */}
                <th className="py-3.5 px-4 w-12 text-center">
                  <input
                    type="checkbox"
                    checked={allCurrentPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all tickets on this page"
                    className="w-4 h-4 rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e] cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4 font-semibold">ID</th>
                <th className="py-3.5 px-4 font-semibold">Photo</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold">AI priority</th>
                <th className="py-3.5 px-4 font-semibold">Location</th>
                <th className="py-3.5 px-4 font-semibold">Reported</th>
                <th className="py-3.5 px-4 font-semibold">Upvotes</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedTickets.map((ticket) => {
                const isSelected = selectedIds.has(ticket.id)

                return (
                  <tr
                    key={ticket.id}
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#f0fdfa]/90 hover:bg-[#ccfbf1]/50'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    {/* Row Checkbox */}
                    <td
                      className="py-3 px-4 text-center"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleSelectOne(ticket.id)
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(ticket.id)}
                        aria-label={`Select ticket ${ticket.id}`}
                        className="w-4 h-4 rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e] cursor-pointer"
                      />
                    </td>

                    {/* ID */}
                    <td className="py-3 px-4 font-bold text-[#0f766e]">
                      <Link
                        to={`/office/tickets/${ticket.id}`}
                        className="hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {ticket.id}
                      </Link>
                    </td>

                    {/* Photo thumbnail */}
                    <td className="py-3 px-4" onClick={() => setViewTicket(ticket)}>
                      <div className="w-9 h-9 rounded-lg bg-slate-200/90 flex items-center justify-center text-slate-400">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4 text-slate-800 font-medium" onClick={() => setViewTicket(ticket)}>
                      {ticket.category}
                    </td>

                    {/* AI priority */}
                    <td className="py-3 px-4" onClick={() => setViewTicket(ticket)}>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          ticket.priority === 'Critical'
                            ? 'bg-rose-100 text-rose-700'
                            : ticket.priority === 'Medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {ticket.priority}
                      </span>
                    </td>

                    {/* Location */}
                    <td className="py-3 px-4 text-slate-700" onClick={() => setViewTicket(ticket)}>
                      {ticket.location}
                    </td>

                    {/* Reported */}
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap" onClick={() => setViewTicket(ticket)}>
                      {ticket.reported}
                    </td>

                    {/* Upvotes */}
                    <td className="py-3 px-4 text-slate-700 font-medium" onClick={() => setViewTicket(ticket)}>
                      {ticket.upvotes}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4" onClick={() => setViewTicket(ticket)}>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          ticket.status === 'Pending'
                            ? 'bg-slate-100 text-slate-700'
                            : ticket.status === 'In progress'
                            ? 'bg-amber-100 text-amber-800'
                            : ticket.status === 'Assigned'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {ticket.status}
                      </span>
                    </td>

                    {/* SLA */}
                    <td
                      className={`py-3 px-4 font-bold whitespace-nowrap ${ticket.slaColor}`}
                      onClick={() => setViewTicket(ticket)}
                    >
                      {ticket.sla}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination matching mockup */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm text-slate-500">
            Showing {paginatedTickets.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
            {Math.min(currentPage * pageSize, 142)} of 142
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold transition ${
                currentPage === 1
                  ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400'
                  : 'bg-white hover:bg-slate-50 text-slate-700 shadow-2xs'
              }`}
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              className={`w-8 h-8 rounded-lg font-bold text-xs flex items-center justify-center transition ${
                currentPage === 1
                  ? 'bg-[#0f766e] text-white shadow-2xs'
                  : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              1
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(2)}
              className={`w-8 h-8 rounded-lg font-bold text-xs flex items-center justify-center transition ${
                currentPage === 2
                  ? 'bg-[#0f766e] text-white shadow-2xs'
                  : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              2
            </button>
            <button
              type="button"
              disabled={currentPage === 2}
              onClick={() => setCurrentPage((p) => Math.min(2, p + 1))}
              className={`px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold transition ${
                currentPage === 2
                  ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400'
                  : 'bg-white hover:bg-slate-50 text-slate-700 shadow-2xs'
              }`}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Assign Selected Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
              Assign {selectedIds.size} Ticket{selectedIds.size > 1 ? 's' : ''} to Crew
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Select an available field engineering crew to dispatch for resolution.
            </p>

            <form onSubmit={handleConfirmAssign} className="space-y-4">
              {/* Selected tickets pill tags */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Selected tickets:
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                  {Array.from(selectedIds).map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 bg-white border border-slate-200 px-2 py-0.5 rounded-md text-xs font-bold text-[#0f766e]"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              </div>

              {/* Crew Selection */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Dispatch to Crew:
                </label>
                <select
                  value={selectedCrew}
                  onChange={(e) => setSelectedCrew(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30"
                >
                  {deptCrews.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dispatch Notes */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Instructions for Field Crew (optional):
                </label>
                <textarea
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  rows={2}
                  placeholder="E.g., Carry asphalt tamper and setup traffic cones near bus bay..."
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl transition shadow-xs"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Quick View Modal */}
      {viewTicket && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-slate-900">{viewTicket.id}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    viewTicket.priority === 'Critical'
                      ? 'bg-rose-100 text-rose-700'
                      : viewTicket.priority === 'Medium'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {viewTicket.priority}
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                  {viewTicket.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewTicket(null)}
                className="text-slate-400 hover:text-slate-700 text-sm p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <span className="text-slate-400 font-medium block">Category & Description</span>
                <div className="font-semibold text-slate-900 mt-0.5">{viewTicket.category}</div>
                <div className="text-slate-600 mt-1">{viewTicket.description}</div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 font-medium block">Location</span>
                  <span className="font-semibold text-slate-800">{viewTicket.location}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Reported At</span>
                  <span className="font-semibold text-slate-800">{viewTicket.reported}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Citizen Upvotes</span>
                  <span className="font-semibold text-slate-800">{viewTicket.upvotes} citizens</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">SLA Remaining</span>
                  <span className={`font-bold ${viewTicket.slaColor}`}>{viewTicket.sla}</span>
                </div>
              </div>

              {viewTicket.assignedCrew && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-400 font-medium block">Assigned Crew</span>
                  <span className="font-semibold text-[#0f766e]">{viewTicket.assignedCrew}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 mt-5">
              <button
                type="button"
                onClick={() => setViewTicket(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(new Set([viewTicket.id]))
                  setViewTicket(null)
                  setAssignModalOpen(true)
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl transition shadow-xs"
              >
                Assign this ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
