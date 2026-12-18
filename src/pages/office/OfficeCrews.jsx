import { useEffect, useState, useMemo, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_CREWS_DATA, getSyncedEngineerStatus } from '../../data/crewsData.js'
import { DEPARTMENT_TICKETS } from '../../data/officeTicketsData.js'
import { createCrew, fetchCrews } from '../../api/crews.js'
import { assignTicket, fetchTickets } from '../../api/tickets.js'

const AVATAR_BG_COLORS = [
  'bg-[#2563eb]',
  'bg-[#7c3aed]',
  'bg-[#0d9488]',
  'bg-[#d97706]',
  'bg-[#e11d48]',
  'bg-[#475569]',
]

function getInitials(name) {
  const parts = (name || 'EN').trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return parts[0].slice(0, 2).toUpperCase()
}

function flattenCrewsToEngineers(crews) {
  const list = []
  for (const c of crews) {
    for (const eng of c.engineers || []) {
      list.push({
        id: eng.id,
        name: eng.name,
        initials: getInitials(eng.name),
        avatarBg: AVATAR_BG_COLORS[list.length % AVATAR_BG_COLORS.length],
        crew: c.code,
        crewId: c.id,
        status: eng.status || 'Available',
        tasks: eng.openTasks ?? 0,
        phone: eng.phone || '—',
        region: c.region || 'Western Province',
      })
    }
  }
  return list
}

function summarizeEngineers(list) {
  return {
    available: list.filter((e) => e.status === 'Available').length,
    onTask: list.filter((e) => e.status === 'On task').length,
    offDuty: list.filter((e) => e.status === 'Off duty').length,
  }
}

export default function OfficeCrews() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'

  const deptData = useMemo(() => {
    return DEPARTMENT_CREWS_DATA[activeDept] || DEPARTMENT_CREWS_DATA.RDA
  }, [activeDept])

  const [crews, setCrews] = useState([])
  const [engineers, setEngineers] = useState([])
  const [summary, setSummary] = useState({ available: 0, onTask: 0, offDuty: 0 })
  const [totalEngineers, setTotalEngineers] = useState(0)
  const [totalCrews, setTotalCrews] = useState(deptData.totalCrews)
  const [loadingCrews, setLoadingCrews] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [pendingTickets, setPendingTickets] = useState([])

  // Right-card form mode & Create crew state (POST /api/crews)
  const [formTab, setFormTab] = useState('crew') // 'crew' | 'engineer'
  const [newCrewCode, setNewCrewCode] = useState('')
  const [newCrewRegion, setNewCrewRegion] = useState('')
  const [creatingCrew, setCreatingCrew] = useState(false)
  const [crewError, setCrewError] = useState('')

  // Add engineer form state
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [crew, setCrew] = useState(deptData.defaultCrew)
  const [region, setRegion] = useState(deptData.defaultRegion)

  useEffect(() => {
    let cancelled = false
    setLoadingCrews(true)
    fetchCrews(user?.role === 'admin' ? activeDept : undefined)
      .then((rows) => {
        if (cancelled) return
        const crewList = Array.isArray(rows) ? rows : []
        const flat = flattenCrewsToEngineers(crewList)
        setCrews(crewList)
        setEngineers(flat)
        setSummary(summarizeEngineers(flat))
        setTotalEngineers(flat.length)
        setTotalCrews(crewList.length)
        setCrew(crewList[0]?.code || deptData.defaultCrew)
        setRegion(crewList[0]?.region || deptData.defaultRegion)
        setIsLive(true)
      })
      .catch(() => {
        if (cancelled) return
        const synced = getSyncedEngineerStatus(activeDept)
        const baseEngineers = deptData.engineers
        const primary = baseEngineers[0]
        let nextEngineers = baseEngineers
        let nextSummary = { ...deptData.summary }

        if (synced && primary && primary.status !== synced) {
          const toKey = (s) =>
            s === 'Available' ? 'available' : s === 'On task' ? 'onTask' : 'offDuty'
          const prevKey = toKey(primary.status)
          const nextKey = toKey(synced)
          nextEngineers = baseEngineers.map((eng, idx) =>
            idx === 0 ? { ...eng, status: synced } : eng
          )
          nextSummary = {
            ...nextSummary,
            [prevKey]: Math.max(0, nextSummary[prevKey] - 1),
            [nextKey]: nextSummary[nextKey] + 1,
          }
        }

        setCrews([])
        setEngineers(nextEngineers)
        setSummary(nextSummary)
        setTotalEngineers(deptData.totalEngineers)
        setTotalCrews(deptData.totalCrews)
        setCrew(deptData.defaultCrew)
        setRegion(deptData.defaultRegion)
        setIsLive(false)
      })
      .finally(() => {
        if (!cancelled) setLoadingCrews(false)
      })

    fetchTickets()
      .then((rows) => {
        if (cancelled) return
        const open = (Array.isArray(rows) ? rows : [])
          .filter((t) => ['Pending', 'Assigned', 'In progress'].includes(t.status))
          .map((t) => ({ id: t.code || `#${t.id}`, numericId: t.id, title: t.title, priority: t.priority }))
        setPendingTickets(open)
        if (open[0]) setSelectedTicketId(open[0].id)
      })
      .catch(() => {
        if (cancelled) return
        const list = DEPARTMENT_TICKETS[activeDept] || DEPARTMENT_TICKETS.RDA
        const open = list.filter((t) => t.status === 'Pending' || t.status === 'Assigned')
        setPendingTickets(open)
        if (open[0]) setSelectedTicketId(open[0].id)
      })

    return () => { cancelled = true }
  }, [deptData, activeDept, user?.role])

  // Assign modal state
  const [assigningEngineer, setAssigningEngineer] = useState(null)
  const [selectedTicketId, setSelectedTicketId] = useState('CF-1042')
  const [assigningTask, setAssigningTask] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)
  const formRef = useRef(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  // Handle Create Crew (POST /api/crews)
  const handleCreateCrew = async (e) => {
    e.preventDefault()
    setCrewError('')
    const code = newCrewCode.trim()
    const reg = newCrewRegion.trim()
    if (!code) {
      setCrewError('Crew code is required.')
      return
    }
    setCreatingCrew(true)
    try {
      const created = await createCrew({ code, region: reg })
      const nextCrew = { ...created, engineers: [] }
      setCrews((prev) => [...prev, nextCrew].sort((a, b) => a.code.localeCompare(b.code)))
      setTotalCrews((n) => n + 1)
      setIsLive(true)
      setNewCrewCode('')
      setNewCrewRegion('')
      showToast(`Crew ${created.code}${created.region ? ` (${created.region})` : ''} created successfully.`)
    } catch (err) {
      setCrewError(err.message || 'Could not create crew.')
    } finally {
      setCreatingCrew(false)
    }
  }

  // Handle Add Engineer Form Submission
  const handleAddEngineer = (e) => {
    e.preventDefault()
    if (!fullName.trim()) return

    const parts = fullName.trim().split(/\s+/)
    const initials =
      parts.length >= 2
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : parts[0].slice(0, 2).toUpperCase()

    const randomColor = AVATAR_BG_COLORS[engineers.length % AVATAR_BG_COLORS.length]

    const newEng = {
      id: `eng-${Date.now()}`,
      name: fullName.trim(),
      initials,
      avatarBg: randomColor,
      crew: crew.trim() || 'R-14',
      status: 'Available',
      tasks: 0,
      phone: phone.trim() || '07X XXX XXXX',
      region: region.trim() || 'Kotte',
    }

    setEngineers((prev) => [newEng, ...prev])
    setSummary((prev) => ({
      ...prev,
      available: prev.available + 1,
    }))
    setTotalEngineers((t) => t + 1)

    setFullName('')
    setPhone('')
    showToast(`Added engineer ${newEng.name} to Crew ${newEng.crew} successfully.`)
  }

  // Handle Assign Ticket to Engineer (PATCH /api/tickets/:id/assign)
  const handleConfirmAssignment = async (e) => {
    e.preventDefault()
    if (!assigningEngineer || assigningTask) return

    if (isLive && selectedTicketId) {
      setAssigningTask(true)
      try {
        await assignTicket(selectedTicketId, {
          engineerId: assigningEngineer.id,
          crewId: assigningEngineer.crewId,
        })
      } catch (err) {
        showToast(err.message || 'Could not assign ticket.')
        setAssigningTask(false)
        return
      } finally {
        setAssigningTask(false)
      }
    }

    setEngineers((prev) =>
      prev.map((eng) =>
        eng.id === assigningEngineer.id
          ? {
              ...eng,
              tasks: eng.tasks + 1,
              status: 'On task',
            }
          : eng
      )
    )

    if (assigningEngineer.status === 'Available') {
      setSummary((prev) => ({
        ...prev,
        available: Math.max(0, prev.available - 1),
        onTask: prev.onTask + 1,
      }))
    }

    const engName = assigningEngineer.name
    setAssigningEngineer(null)
    showToast(`Ticket ${selectedTicketId} assigned to ${engName} successfully.`)
  }

  const handleScrollToAdd = () => {
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth' })
      const firstInput = formRef.current.querySelector('input')
      if (firstInput) firstInput.focus()
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Page Header: Title, Subtitle, and Add engineer action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Crews and field engineers
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {totalEngineers} engineer{totalEngineers === 1 ? '' : 's'} in {totalCrews} crew{totalCrews === 1 ? '' : 's'} · {summary.available} available now
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormTab('crew')
            handleScrollToAdd()
          }}
          className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          Create crew
        </button>
      </div>

      {/* Row 1: KPI Summary Cards matching mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        {/* Available Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">Available</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {summary.available}
          </div>
        </div>

        {/* On task Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">On task</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {summary.onTask}
          </div>
        </div>

        {/* Off duty Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition">
          <span className="text-xs sm:text-sm font-medium text-slate-500">Off duty</span>
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1.5">
            {summary.offDuty}
          </div>
        </div>
      </div>

      {/* Department Crews Strip (live from GET /api/crews) */}
      {isLive && crews.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {crews.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200/90 text-xs shadow-2xs"
            >
              <strong className="font-bold text-[#0f766e]">{c.code}</strong>
              {c.region && <span className="text-slate-500">{c.region}</span>}
              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                {(c.engineers || []).length} eng
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Row 2: Main 2-Column Section (Engineers Table on Left + Add Engineer on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Engineers Table */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                  <th className="py-3 px-4 font-semibold">Engineer</th>
                  <th className="py-3 px-4 font-semibold">Crew</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Tasks</th>
                  <th className="py-3 px-4 font-semibold">Phone</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingCrews ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      Loading crews and engineers...
                    </td>
                  </tr>
                ) : engineers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      No active engineers assigned to crews in this department yet.
                    </td>
                  </tr>
                ) : (
                engineers.map((eng) => (
                  <tr
                    key={eng.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    {/* Engineer (Avatar + Name) */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full ${eng.avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs`}
                        >
                          {eng.initials}
                        </div>
                        <span className="font-bold text-slate-900 whitespace-nowrap">
                          {eng.name}
                        </span>
                      </div>
                    </td>

                    {/* Crew */}
                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {eng.crew}
                    </td>

                    {/* Read-only Live Field Status Pill */}
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          eng.status === 'Available'
                            ? 'bg-emerald-100 text-emerald-800'
                            : eng.status === 'On task'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {eng.status}
                      </span>
                    </td>

                    {/* Tasks */}
                    <td className="py-3 px-4 text-slate-800 font-semibold">
                      {eng.tasks}
                    </td>

                    {/* Phone */}
                    <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                      {eng.phone}
                    </td>

                    {/* Assign Action Button */}
                    <td className="py-3 px-4 text-right">
                      {eng.status === 'Available' ? (
                        <button
                          type="button"
                          onClick={() => setAssigningEngineer(eng)}
                          className="py-1.5 px-4 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs rounded-xl transition shadow-xs cursor-pointer"
                        >
                          Assign
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAssigningEngineer(eng)}
                          className="py-1.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl transition shadow-2xs cursor-pointer"
                        >
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Create Crew (POST /api/crews) & Add Engineer Card */}
        <div
          ref={formRef}
          className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
        >
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/70 mb-4 w-full">
            <button
              type="button"
              onClick={() => setFormTab('crew')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                formTab === 'crew'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create crew
            </button>
            <button
              type="button"
              onClick={() => setFormTab('engineer')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                formTab === 'engineer'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Add engineer
            </button>
          </div>

          {formTab === 'crew' ? (
            <>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
                Create new crew
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Add a field crew to {activeDept}.
              </p>

              {crewError && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {crewError}
                </div>
              )}

              <form onSubmit={handleCreateCrew} className="space-y-4">
                <div>
                  <label htmlFor="crew-code" className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Crew code
                  </label>
                  <input
                    id="crew-code"
                    type="text"
                    required
                    value={newCrewCode}
                    onChange={(e) => setNewCrewCode(e.target.value)}
                    placeholder="e.g., R-20"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                <div>
                  <label htmlFor="crew-region" className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Region (optional)
                  </label>
                  <input
                    id="crew-region"
                    type="text"
                    value={newCrewRegion}
                    onChange={(e) => setNewCrewRegion(e.target.value)}
                    placeholder="e.g., Maharagama"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewCrewCode('')
                      setNewCrewRegion('')
                      setCrewError('')
                    }}
                    className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="submit"
                    disabled={creatingCrew}
                    className="flex-1 py-2.5 px-4 bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
                  >
                    {creatingCrew ? 'Creating...' : 'Create crew'}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4">
                Add engineer
              </h2>

              <form onSubmit={handleAddEngineer} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07X XXX XXXX"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                {/* Crew */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Crew
                  </label>
                  <input
                    type="text"
                    required
                    value={crew}
                    onChange={(e) => setCrew(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                {/* Region */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Region
                  </label>
                  <input
                    type="text"
                    required
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                  />
                </div>

                {/* Action Buttons: Cancel and Add engineer */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFullName('')
                      setPhone('')
                    }}
                    className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
                  >
                    Add engineer
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Assign Task Modal */}
      {assigningEngineer && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
              Assign Task to {assigningEngineer.name}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Crew: {assigningEngineer.crew} · Region: {assigningEngineer.region}
            </p>

            <form onSubmit={handleConfirmAssignment} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Select Pending Ticket:
                </label>
                <select
                  value={selectedTicketId}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30"
                >
                  {pendingTickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.title} ({t.priority})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssigningEngineer(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningTask || pendingTickets.length === 0}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition shadow-xs"
                >
                  {assigningTask ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
