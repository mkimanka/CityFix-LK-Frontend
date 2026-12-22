import { useCallback, useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { getUserOffice } from '../../data/departments.js'
import { useSocketEvent } from '../../context/SocketContext.jsx'
import { DEPARTMENT_TASKS, ENGINEER_PROFILES } from '../../data/engineerTasks.js'
import { getSyncedEngineerStatus, setSyncedEngineerStatus } from '../../data/crewsData.js'
import NavigateModal from '../../components/NavigateModal.jsx'
import { fetchTickets, startTicketWork, submitTicketProof } from '../../api/tickets.js'
import { assetUrl } from '../../api/client.js'

function formatSlaLeft(minutesLeft, breached) {
  if (breached || minutesLeft <= 0) return 'Breached'
  if (minutesLeft < 60) return `${minutesLeft}m left`
  const hrs = Math.floor(minutesLeft / 60)
  const mins = minutesLeft % 60
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`
}

function mapEngineerTask(row) {
  const lat = Number(row.lat ?? 6.8905)
  const lng = Number(row.lng ?? 79.9183)
  return {
    id: row.code || `CF-${1000 + Number(row.id)}`,
    numericId: row.id,
    dept: row.department_id,
    title: row.title,
    category: row.category || 'Issue',
    severity: row.priority || 'Medium',
    status: row.status,
    distance: row.address || row.ward || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    shortAddress: row.address || row.ward || 'Assigned location',
    coords: { lat, lng },
    photoUrl: assetUrl(row.photo),
    slaAtRisk: Boolean(row.sla_breached) || (row.sla_minutes_left ?? 999) <= 240,
    slaRemaining: formatSlaLeft(row.sla_minutes_left ?? 0, row.sla_breached),
    resolvedAt: row.resolved_at,
  }
}

const SEVERITY_STYLE = {
  Critical: 'bg-red-100 text-red-700',
  High: 'bg-orange-100 text-orange-800',
  Medium: 'bg-amber-100 text-amber-800',
  Low: 'bg-emerald-100 text-emerald-700',
}

const STATUS_STYLE = {
  Assigned: 'bg-blue-100 text-blue-700',
  'In progress': 'bg-amber-100 text-amber-800',
  'Awaiting verification': 'bg-purple-100 text-purple-700',
  Resolved: 'bg-emerald-100 text-emerald-700',
  Completed: 'bg-emerald-100 text-emerald-700',
}

export default function MyTasks() {
  const { user } = useAuth()
  const deptId = user?.dept || 'RDA'
  const profile = ENGINEER_PROFILES[deptId] || ENGINEER_PROFILES.RDA
  const engineerName =
    user?.name && user.name.toLowerCase() !== 'engineer' ? user.name : profile.name

  const [tasks, setTasks] = useState([])
  const [loadingTasks, setLoadingTasks] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [completedToday, setCompletedToday] = useState(0)
  const [proofTask, setProofTask] = useState(null)
  const [proofPhotoUrl, setProofPhotoUrl] = useState(null)
  const [proofPhotoFile, setProofPhotoFile] = useState(null)
  const [proofNotes, setProofNotes] = useState('')
  const [submittingProof, setSubmittingProof] = useState(false)
  const [navTask, setNavTask] = useState(null)
  const [toastMsg, setToastMsg] = useState(null)
  const [dutyStatus, setDutyStatus] = useState(
    () => getSyncedEngineerStatus(deptId) || 'Available'
  )
  const proofInputRef = useRef(null)

  const loadTasks = useCallback((silent = false) => {
    if (!silent) setLoadingTasks(true)
    setDutyStatus(getSyncedEngineerStatus(deptId) || 'Available')
    fetchTickets()
      .then((rows) => {
        const mapped = (Array.isArray(rows) ? rows : []).map(mapEngineerTask)
        setTasks(mapped)
        const doneCount = mapped.filter(
          (t) => t.status === 'Resolved' || t.status === 'Awaiting verification'
        ).length
        setCompletedToday(doneCount)
        setIsLive(true)
      })
      .catch(() => {
        if (!silent) {
          setTasks(DEPARTMENT_TASKS[deptId] || DEPARTMENT_TASKS.RDA)
          setCompletedToday(2)
          setIsLive(false)
        }
      })
      .finally(() => {
        if (!silent) setLoadingTasks(false)
      })
  }, [deptId])

  // Fetch assigned tasks from GET /api/tickets (fallback to mock if offline)
  useEffect(() => {
    loadTasks(false)
  }, [loadTasks])

  // WS-4 & WS-3: live task assignment and status updates for field engineer
  useSocketEvent('ticket:assigned', () => loadTasks(true))
  useSocketEvent('ticket:updated', () => loadTasks(true))

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 2800)
  }

  const activeTasks = tasks.filter(
    (t) => !['Completed', 'Resolved', 'Awaiting verification', 'Rejected'].includes(t.status)
  )
  const assignedCount = activeTasks.filter((t) => t.status === 'Assigned').length
  const inProgressCount = activeTasks.filter((t) => t.status === 'In progress').length
  const slaRiskCount = activeTasks.filter((t) => t.slaAtRisk).length

  const handleStartWork = async (taskId) => {
    if (isLive) {
      try {
        await startTicketWork(taskId)
      } catch (err) {
        showToast(err.message || 'Could not start work.')
        return
      }
    }
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'In progress' } : t))
    )
    setDutyStatus('On task')
    setSyncedEngineerStatus(deptId, 'On task')
    showToast(`Started work on ${taskId}. Status updated to In progress.`)
  }

  const handleToggleDuty = (nextStatus) => {
    setDutyStatus(nextStatus)
    setSyncedEngineerStatus(deptId, nextStatus)
    showToast(`Duty status set to ${nextStatus}.`)
  }

  const openProofModal = (task) => {
    setProofTask(task)
    setProofPhotoUrl(null)
    setProofPhotoFile(null)
    setProofNotes('')
  }

  const handleProofFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setProofPhotoUrl(URL.createObjectURL(file))
    setProofPhotoFile(file)
  }

  const handleSubmitProof = async (e) => {
    e.preventDefault()
    if (!proofTask || submittingProof) return
    const finishedId = proofTask.id

    if (isLive) {
      if (!proofPhotoFile) {
        showToast('Please select an after photo before submitting.')
        return
      }
      setSubmittingProof(true)
      try {
        await submitTicketProof(proofTask.numericId ?? proofTask.id, {
          photo: proofPhotoFile,
          lat: proofTask.coords?.lat,
          lng: proofTask.coords?.lng,
          notes: proofNotes.trim() || undefined,
        })
      } catch (err) {
        showToast(err.message || 'Could not upload proof.')
        setSubmittingProof(false)
        return
      } finally {
        setSubmittingProof(false)
      }
    }

    setTasks((prev) => {
      const next = prev.map((t) =>
        t.id === finishedId
          ? { ...t, status: isLive ? 'Awaiting verification' : 'Completed', slaAtRisk: false }
          : t
      )
      const stillWorking = next.some((t) => t.status === 'In progress')
      const nextDuty = stillWorking ? 'On task' : 'Available'
      setDutyStatus(nextDuty)
      setSyncedEngineerStatus(deptId, nextDuty)
      return next
    })
    setCompletedToday((c) => c + 1)
    setProofTask(null)
    setProofPhotoFile(null)
    showToast(`Completion proof uploaded for ${finishedId}. Sent for verification!`)
  }

  return (
    <div className="flex flex-col">
      {/* Page Title & Subtitle */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
              My tasks
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {engineerName} · {user?.crewCode ? `Crew ${user.crewCode}` : getUserOffice(user)} · sorted by priority and SLA deadline.
          </p>
        </div>

        {/* Duty Status Switcher for Field Engineer */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 text-xs font-semibold">
            {['Available', 'Off duty'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleToggleDuty(opt)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  dutyStatus === opt
                    ? opt === 'Available'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-slate-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt}
              </button>
            ))}
            {dutyStatus === 'On task' && (
              <span className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-semibold ml-0.5">
                On task
              </span>
            )}
          </div>

          {toastMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3.5 py-2 rounded-xl shadow-2xs">
              ✓ {toastMsg}
            </div>
          )}
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">Assigned</div>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight mt-1 tabular-nums">
            {assignedCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">In progress</div>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight mt-1 tabular-nums">
            {inProgressCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">Completed today</div>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight mt-1 tabular-nums">
            {completedToday}
          </div>
        </div>

        <div className="bg-[#fee2e2]/60 rounded-2xl border border-red-300/90 shadow-sm p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-red-700">SLA at risk</div>
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-red-700 tracking-tight mt-1 tabular-nums">
            {slaRiskCount}
          </div>
        </div>
      </div>

      {/* Task Cards Stack */}
      {loadingTasks ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
          Loading assigned tasks...
        </div>
      ) : activeTasks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
          All assigned tasks have been completed. Great work!
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {activeTasks.map((task) => {
            const isInProgress = task.status === 'In progress'
            return (
              <div
                key={task.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs transition-all ${
                  task.slaAtRisk
                    ? 'border-red-300/90 hover:border-red-400'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                {/* Left: Photo + Task Metadata */}
                <Link
                  to={`/engineer/tasks/${task.id}`}
                  className="flex items-center gap-4 min-w-0 flex-1 group"
                >
                  {task.photoUrl ? (
                    <img
                      src={task.photoUrl}
                      alt={task.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex items-center justify-center text-xs font-medium text-slate-700">
                      Photo
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#0f766e] transition-colors leading-snug">
                      {task.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {task.id} · {task.category} · {task.distance}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          SEVERITY_STYLE[task.severity] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {task.severity}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          STATUS_STYLE[task.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Middle-Right: SLA Remaining + Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between md:justify-end gap-3 sm:gap-6 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 md:pl-0">
                  <div className="flex sm:block items-center justify-between md:text-left sm:min-w-[96px]">
                    <div className="text-[11px] font-medium text-slate-500">
                      SLA remaining
                    </div>
                    <div
                      className={`text-sm sm:text-base font-extrabold tracking-tight sm:mt-0.5 ${
                        task.slaAtRisk ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {task.slaRemaining}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
                    {isInProgress ? (
                      <Link
                        to={`/engineer/tasks/${task.id}`}
                        className="flex-1 sm:flex-initial sm:min-w-[116px] h-10 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-[13px] shadow-2xs transition-colors inline-flex items-center justify-center"
                      >
                        Upload proof
                      </Link>
                    ) : (
                      <Link
                        to={`/engineer/tasks/${task.id}`}
                        className="flex-1 sm:flex-initial sm:min-w-[116px] h-10 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-[13px] shadow-2xs transition-colors inline-flex items-center justify-center"
                      >
                        Start work
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => setNavTask(task)}
                      className="flex-1 sm:flex-initial sm:min-w-[92px] h-10 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs sm:text-[13px] transition-colors"
                    >
                      Navigate
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Proof Modal */}
      {proofTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setProofTask(null)}
        >
          <form
            onSubmit={handleSubmitProof}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <div className="text-xs font-semibold text-slate-400">{proofTask.id}</div>
                <h3 className="text-lg font-bold text-slate-900">Upload completion proof</h3>
                <p className="text-xs text-slate-500 mt-0.5">{proofTask.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setProofTask(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <input
              ref={proofInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleProofFile}
              className="hidden"
            />

            <div
              onClick={() => proofInputRef.current?.click()}
              className="w-full h-40 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 flex flex-col items-center justify-center cursor-pointer overflow-hidden relative transition-colors"
            >
              {proofPhotoUrl ? (
                <img
                  src={proofPhotoUrl}
                  alt="Completion proof preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                  <span className="text-xs font-semibold text-slate-700 mt-2">
                    Tap to capture or upload &quot;After&quot; photo
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5">
                    GPS timestamp will be attached automatically
                  </span>
                </>
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="proof-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Work summary (optional)
              </label>
              <textarea
                id="proof-notes"
                rows={3}
                value={proofNotes}
                onChange={(e) => setProofNotes(e.target.value)}
                placeholder="e.g., Cold-mix asphalt applied and compacted, road cleared."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>

            <div className="flex gap-2.5 mt-5">
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Submit proof &amp; complete
              </button>
              <button
                type="button"
                onClick={() => setProofTask(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Navigate / Live GPS Directions Modal */}
      <NavigateModal task={navTask} onClose={() => setNavTask(null)} />
    </div>
  )
}
