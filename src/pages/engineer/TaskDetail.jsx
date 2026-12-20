import { useEffect, useState, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENTS, getDept, getUserOffice } from '../../data/departments.js'
import { ENGINEER_PROFILES, findTaskById } from '../../data/engineerTasks.js'
import { setSyncedEngineerStatus } from '../../data/crewsData.js'
import LocationPinMap from '../../components/LocationPinMap.jsx'
import CameraCaptureModal from '../../components/CameraCaptureModal.jsx'
import NavigateModal from '../../components/NavigateModal.jsx'
import TicketComments from '../../components/TicketComments.jsx'
import { fetchTicketById, startTicketWork, submitTicketProof } from '../../api/tickets.js'
import { assetUrl } from '../../api/client.js'

async function dataUrlToFile(dataUrl, filename = 'after-proof.jpg') {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return new File([blob], filename, { type: blob.type || 'image/jpeg' })
}

function formatSlaRemaining(minutesLeft, breached) {
  if (breached || minutesLeft <= 0) return 'SLA Breached'
  if (minutesLeft < 60) return `${minutesLeft}m left`
  const hrs = Math.floor(minutesLeft / 60)
  const mins = minutesLeft % 60
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`
}

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-LK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function mapApiTask(row, fallbackTask) {
  const lat = Number(row.lat ?? fallbackTask.coords.lat)
  const lng = Number(row.lng ?? fallbackTask.coords.lng)
  const photos = Array.isArray(row.photos) ? row.photos : []
  const reportPhoto = assetUrl(row.photo || photos.find((p) => p.kind === 'report')?.url)
  const afterPhoto = assetUrl(
    photos.find((p) => p.kind === 'after')?.url || row.proofs?.[row.proofs.length - 1]?.photo_url
  )
  return {
    ...fallbackTask,
    id: row.code || `CF-${1000 + Number(row.id)}`,
    numericId: row.id,
    dept: row.department_id || fallbackTask.dept,
    office: row.office || fallbackTask.office,
    title: row.title,
    description: row.description || `${row.category} reported at ${row.address || 'location'}.`,
    category: row.category,
    severity: row.priority || 'Medium',
    severityScore: `${row.severity_score ?? 5} / 10`,
    status: row.status,
    coords: { lat, lng },
    shortAddress: row.address || row.ward || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    slaAtRisk: Boolean(row.sla_breached) || (row.sla_minutes_left ?? 999) < 240,
    slaRemaining: formatSlaRemaining(row.sla_minutes_left ?? 0, row.sla_breached),
    dueLabel: row.sla_due ? `Due ${formatDateTime(row.sla_due)}` : fallbackTask.dueLabel,
    reportedTime: formatDateTime(row.created_at),
    assignedTime: formatDateTime(row.assigned_at) || 'Recently',
    photoUrl: reportPhoto,
    afterPhotoUrl: afterPhoto,
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    proofs: Array.isArray(row.proofs) ? row.proofs : [],
    comments: Array.isArray(row.comments) ? row.comments : [],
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
  'Transfer requested': 'bg-red-100 text-red-700',
}

export default function TaskDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const deptId = user?.dept || 'RDA'
  const fallbackTask = findTaskById(id, deptId)
  const [task, setTask] = useState(fallbackTask)
  const [isLive, setIsLive] = useState(false)
  const dept = getDept(task.dept || deptId)
  const profile = ENGINEER_PROFILES[task.dept || deptId] || ENGINEER_PROFILES.RDA

  const draftKey = `cityfix_task_draft_${task.id}`
  const savedDraft = (() => {
    try {
      return JSON.parse(localStorage.getItem(draftKey))
    } catch {
      return null
    }
  })()

  const [status, setStatus] = useState(savedDraft?.status || task.status)
  const [beforePhotoUrl, setBeforePhotoUrl] = useState(savedDraft?.beforePhotoUrl || null)
  const [afterPhotoUrl, setAfterPhotoUrl] = useState(savedDraft?.afterPhotoUrl || null)
  const [afterPhotoFile, setAfterPhotoFile] = useState(null)
  const [proofCoords, setProofCoords] = useState(null) // null -> uses task.coords, or live GPS when captured
  const [startingWork, setStartingWork] = useState(false)
  const [submittingProof, setSubmittingProof] = useState(false)
  const [proofError, setProofError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchTicketById(id)
      .then((data) => {
        if (cancelled) return
        const mapped = mapApiTask(data, fallbackTask)
        setTask(mapped)
        setStatus(mapped.status)
        if (mapped.photoUrl) setBeforePhotoUrl((prev) => prev || mapped.photoUrl)
        if (mapped.afterPhotoUrl) setAfterPhotoUrl((prev) => prev || mapped.afterPhotoUrl)
        setIsLive(true)
      })
      .catch(() => {
        if (cancelled) return
        setTask(fallbackTask)
        setIsLive(false)
      })
    return () => { cancelled = true }
  }, [id, deptId])
  const [workNotes, setWorkNotes] = useState(savedDraft?.workNotes || '')
  const [bannerMsg, setBannerMsg] = useState(null)
  const [actionNotice, setActionNotice] = useState(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferDept, setTransferDept] = useState(
    DEPARTMENTS.find((d) => d.id !== dept.id)?.id || 'NWSDB'
  )
  const [transferReason, setTransferReason] = useState('')
  const [cameraTarget, setCameraTarget] = useState(null) // null | 'before' | 'after'
  const [navModalOpen, setNavModalOpen] = useState(false)

  const uploadSectionRef = useRef(null)
  const beforeInputRef = useRef(null)
  const afterCameraRef = useRef(null)
  const afterUploadRef = useRef(null)

  const activeCoords = proofCoords || task.coords
  const coordsText = `${activeCoords.lat.toFixed(4)} N, ${activeCoords.lng.toFixed(4)} E`

  const flashBanner = (msg, tone = 'success') => {
    setBannerMsg({ msg, tone })
    setTimeout(() => setBannerMsg(null), 3500)
  }

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProofCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        })
        flashBanner('Live device GPS attached to proof.')
      },
      () => flashBanner('Could not read device GPS — using task coordinates.', 'warn'),
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handleStartAndScroll = async () => {
    if (status === 'Assigned') {
      if (isLive && !startingWork) {
        setStartingWork(true)
        try {
          await startTicketWork(task.numericId ?? task.id)
          const refreshed = await fetchTicketById(task.numericId ?? task.id)
          const mapped = mapApiTask(refreshed, fallbackTask)
          setTask(mapped)
          setStatus(mapped.status)
          setSyncedEngineerStatus(deptId, 'On task')
          flashBanner('Work started — status updated to In progress.')
        } catch (err) {
          flashBanner(err.message || 'Could not start work.', 'warn')
        } finally {
          setStartingWork(false)
        }
      } else {
        setStatus('In progress')
        setSyncedEngineerStatus(deptId, 'On task')
        flashBanner('Work started — status updated to In progress.')
      }
    }
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleBeforeFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBeforePhotoUrl(URL.createObjectURL(file))
    flashBanner('Before photo updated.')
  }

  const handleAfterFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAfterPhotoUrl(URL.createObjectURL(file))
    setAfterPhotoFile(file)
    setProofError('')
    flashBanner('After photo attached with GPS & timestamp.')
  }

  const handleMarkCompleted = async (e) => {
    e.preventDefault()
    setProofError('')

    if (isLive) {
      if (!afterPhotoFile) {
        setProofError('Please take or upload an after photo before submitting proof.')
        return
      }
      if (submittingProof) return
      setSubmittingProof(true)
      try {
        const res = await submitTicketProof(task.numericId ?? task.id, {
          photo: afterPhotoFile,
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          notes: workNotes.trim() || undefined,
        })
        const refreshed = await fetchTicketById(task.numericId ?? task.id)
        const mapped = mapApiTask(refreshed, fallbackTask)
        setTask(mapped)
        setStatus(mapped.status)
        if (mapped.afterPhotoUrl) setAfterPhotoUrl(mapped.afterPhotoUrl)
        setAfterPhotoFile(null)
        setSyncedEngineerStatus(deptId, 'Available')
        const gpsNote = res.gpsOk ? 'GPS check passed' : 'GPS check flagged (>100 m)'
        setActionNotice(`Proof submitted (${gpsNote})`)
        flashBanner(`Proof submitted for office verification! (${gpsNote})`, res.gpsOk ? 'success' : 'warn')
      } catch (err) {
        setProofError(err.message || 'Failed to submit completion proof.')
      } finally {
        setSubmittingProof(false)
      }
      return
    }

    setStatus('Completed')
    setSyncedEngineerStatus(deptId, 'Available')
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ status: 'Completed', beforePhotoUrl, afterPhotoUrl, workNotes })
      )
    } catch {
      // Ignore storage quota errors for large base64 images
    }
    setActionNotice('Proof submitted for verification!')
    flashBanner('Proof of work submitted for verification! Task marked as completed.')
  }

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ status, beforePhotoUrl, afterPhotoUrl, workNotes })
      )
    } catch {
      // Ignore storage quota errors for large base64 images
    }
    setActionNotice('Draft saved.')
    flashBanner('Draft saved locally with attached photos and notes.')
  }

  const handleTransferSubmit = (e) => {
    e.preventDefault()
    const targetOffice = getDept(transferDept).office
    setStatus('Transfer requested')
    setTransferOpen(false)
    setTransferReason('')
    flashBanner(`Transfer request sent to office admin for reassignment to ${targetOffice}.`, 'warn')
  }

  const workStarted = ['In progress', 'Awaiting verification', 'Resolved', 'Completed'].includes(status)
  const proofSubmitted = ['Awaiting verification', 'Resolved', 'Completed'].includes(status)

  return (
    <div className="flex flex-col">
      {/* Hidden File Inputs */}
      <input
        ref={beforeInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleBeforeFile}
        className="hidden"
      />
      <input
        ref={afterCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleAfterFile}
        className="hidden"
      />
      <input
        ref={afterUploadRef}
        type="file"
        accept="image/*"
        onChange={handleAfterFile}
        className="hidden"
      />

      {/* Back Link */}
      <Link
        to="/engineer/tasks"
        className="text-xs sm:text-[13px] font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline inline-flex items-center gap-1 self-start mb-1.5"
      >
        Back to my tasks
      </Link>

      {/* Title & Status Badges Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 leading-tight">
            {task.title}
          </h1>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              SEVERITY_STYLE[task.severity] || 'bg-slate-100 text-slate-700'
            }`}
          >
            {task.severity}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              STATUS_STYLE[status] || 'bg-slate-100 text-slate-700'
            }`}
          >
            {status}
          </span>
          <span className="text-xs sm:text-sm font-medium text-slate-500">{task.id}</span>
          {isLive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          )}
        </div>

        {bannerMsg && (
          <div
            className={`text-xs font-semibold px-3.5 py-2 rounded-xl border shadow-2xs ${
              bannerMsg.tone === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            ✓ {bannerMsg.msg}
          </div>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (~65% / 8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Card 1: Citizen Photo & Map Preview */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {task.photoUrl ? (
                <img
                  src={task.photoUrl}
                  alt={task.title}
                  className="h-[200px] sm:h-[220px] w-full rounded-xl object-cover bg-slate-200"
                />
              ) : (
                <div className="h-[200px] sm:h-[220px] rounded-xl bg-[#cbd5e1]/85 flex items-center justify-center text-xs sm:text-sm font-medium text-slate-700">
                  Citizen photo
                </div>
              )}
              <div className="relative">
                <LocationPinMap
                  lat={task.coords.lat}
                  lng={task.coords.lng}
                  color={
                    task.severity === 'Critical'
                      ? '#dc2626'
                      : task.severity === 'Medium'
                      ? '#d97706'
                      : '#2563eb'
                  }
                />
                <button
                  type="button"
                  onClick={() => setNavModalOpen(true)}
                  className="absolute top-2.5 right-2.5 z-10 px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-xs text-[11px] font-semibold text-[#0f766e]"
                >
                  Open route map ↗
                </button>
              </div>
            </div>
          </section>

          {/* Card 2: Description */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-2">
              Description
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {task.description}
            </p>
          </section>

          {/* Card 3: Progress Timeline */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-3.5">
              Progress
            </h2>
            {isLive && task.timeline?.length > 0 ? (
              <ul className="space-y-3">
                {task.timeline.map((ev) => (
                  <li key={ev.id} className="flex items-start gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                    <div>
                      <div className="text-xs sm:text-[13px] text-slate-800">
                        <strong className="font-bold text-slate-900">{ev.title}</strong>
                        {ev.actor ? ` · ${ev.actor}` : ''}
                      </div>
                      {ev.note && <div className="text-xs text-slate-500 mt-0.5">{ev.note}</div>}
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTime(ev.created_at)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <div>
                  <div className="text-xs sm:text-[13px] text-slate-800">
                    <strong className="font-bold text-slate-900">Reported</strong> by citizen
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{task.reportedTime}</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <div>
                  <div className="text-xs sm:text-[13px] text-slate-800">
                    <strong className="font-bold text-slate-900">AI classified</strong> as {task.category}, {task.severity}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{task.reportedTime}</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <div>
                  <div className="text-xs sm:text-[13px] text-slate-800">
                    <strong className="font-bold text-slate-900">Assigned</strong> to {profile.crew} by {profile.supervisor}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{task.assignedTime}</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                    workStarted ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                />
                <div>
                  <div className="text-xs sm:text-[13px] font-bold text-slate-900">
                    Work in progress
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {workStarted ? 'Started just now' : 'Not started'}
                  </div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                    proofSubmitted ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                />
                <div>
                  <div className="text-xs sm:text-[13px] font-bold text-slate-900">
                    Proof verified
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {proofSubmitted ? 'Sent for office verification' : 'Waiting'}
                  </div>
                </div>
              </li>
            </ul>
            )}
          </section>

          {/* Card 3.5: Comments */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <TicketComments
              ticketId={task.numericId ?? task.id}
              initialComments={task.comments || []}
              onCommentAdded={(c) =>
                setTask((prev) => ({ ...prev, comments: [...(prev.comments || []), c] }))
              }
            />
          </section>

          {/* Card 4: Upload Proof of Work */}
          <form
            ref={uploadSectionRef}
            onSubmit={handleMarkCompleted}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 scroll-mt-20"
          >
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">
              Upload proof of work
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Add a before and an after photo, then send for verification.
            </p>

            {/* Before & After Photo Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Before Photo */}
              <div>
                <div className="text-xs font-bold text-slate-800 mb-2">Before photo</div>
                <div className="h-[175px] rounded-xl bg-[#cbd5e1]/85 flex items-center justify-center overflow-hidden relative">
                  {beforePhotoUrl ? (
                    <img
                      src={beforePhotoUrl}
                      alt="Before work preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-medium text-slate-700 px-3 text-center">
                      {task.beforeLabel}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={() => setCameraTarget('before')}
                    className="h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors"
                  >
                    Retake
                  </button>
                  <div className="h-9 rounded-lg bg-emerald-100/90 text-emerald-700 text-xs font-semibold flex items-center justify-center">
                    Added
                  </div>
                </div>
              </div>

              {/* After Photo */}
              <div>
                <div className="text-xs font-bold text-slate-800 mb-2">After photo</div>
                <div
                  onClick={() => afterUploadRef.current?.click()}
                  className="h-[175px] rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/80 hover:bg-slate-100/70 flex flex-col items-center justify-center gap-2 cursor-pointer overflow-hidden relative transition-colors"
                >
                  {afterPhotoUrl ? (
                    <img
                      src={afterPhotoUrl}
                      alt="After work preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#475569"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                        <circle cx="12" cy="13" r="3" />
                      </svg>
                      <span className="text-xs font-medium text-slate-600 px-3 text-center">
                        Take or upload the after photo
                      </span>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={() => setCameraTarget('after')}
                    className="h-9 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                  >
                    Take photo
                  </button>
                  <button
                    type="button"
                    onClick={() => afterUploadRef.current?.click()}
                    className="h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors"
                  >
                    Upload
                  </button>
                </div>
              </div>
            </div>

            {/* GPS & Timestamp Pills */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className="bg-blue-100/80 text-blue-700 text-[11px] font-semibold px-3 py-1 rounded-full">
                GPS {coordsText} {proofCoords ? '(live GPS)' : '(site pin)'}
              </span>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                className="text-[11px] font-semibold text-[#0f766e] hover:underline px-2 py-1 cursor-pointer"
              >
                Use my GPS
              </button>
              <span className="bg-blue-100/80 text-blue-700 text-[11px] font-semibold px-3 py-1 rounded-full">
                Timestamp added automatically
              </span>
            </div>

            {proofError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {proofError}
              </div>
            )}

            {/* Work Notes */}
            <div className="mt-4">
              <label
                htmlFor="engineer-work-notes"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Work notes
              </label>
              <textarea
                id="engineer-work-notes"
                rows={3}
                value={workNotes}
                onChange={(e) => setWorkNotes(e.target.value)}
                placeholder="Materials used, anything the verifier should know"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e] resize-y"
              />
            </div>

            {/* Bottom Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 mt-4">
              <button
                type="submit"
                disabled={submittingProof || proofSubmitted}
                className={`h-10 px-5 rounded-xl font-semibold text-xs sm:text-sm shadow-2xs transition-colors disabled:opacity-60 ${
                  proofSubmitted
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-[#0f766e] hover:bg-[#115e59] text-white cursor-pointer'
                }`}
              >
                {submittingProof
                  ? 'Uploading proof...'
                  : proofSubmitted
                    ? status === 'Resolved'
                      ? 'Resolved ✓'
                      : 'Awaiting verification ✓'
                    : 'Submit proof & complete'}
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="h-10 px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Save draft
              </button>

              {actionNotice && (
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                  ✓ {actionNotice}
                </span>
              )}

              {proofSubmitted && (
                <Link
                  to="/engineer/completed"
                  className="text-xs font-semibold text-[#0f766e] hover:underline ml-auto"
                >
                  View in Completed →
                </Link>
              )}
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN (~35% / 4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* SLA Remaining Card */}
          <section
            className={`rounded-2xl border shadow-2xs p-4 sm:p-5 ${
              task.slaAtRisk && status !== 'Completed'
                ? 'bg-[#fee2e2]/80 border-red-300/90'
                : 'bg-white border-slate-200/80'
            }`}
          >
            <div
              className={`text-xs font-semibold ${
                task.slaAtRisk && status !== 'Completed' ? 'text-red-700' : 'text-slate-500'
              }`}
            >
              SLA remaining
            </div>
            <div
              className={`text-2xl sm:text-[26px] font-extrabold tracking-tight mt-0.5 ${
                task.slaAtRisk && status !== 'Completed' ? 'text-red-800' : 'text-slate-900'
              }`}
            >
              {status === 'Completed' ? 'Completed' : task.slaRemaining}
            </div>
            <div
              className={`text-xs mt-0.5 ${
                task.slaAtRisk && status !== 'Completed' ? 'text-red-700/90' : 'text-slate-500'
              }`}
            >
              {status === 'Completed' ? 'Proof sent for verification' : task.dueLabel}
            </div>
          </section>

          {/* Details Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-3">
              Details
            </h2>
            <dl className="space-y-2.5 text-xs sm:text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 font-medium">Category</dt>
                <dd className="font-bold text-slate-900 text-right">{task.category}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 font-medium">Severity</dt>
                <dd className="font-bold text-slate-900 text-right">{task.severityScore}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 font-medium">Address</dt>
                <dd className="font-bold text-slate-900 text-right">{task.shortAddress}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 font-medium">Distance</dt>
                <dd className="font-bold text-slate-900 text-right">{task.distance}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 font-medium">Office</dt>
                <dd className="font-bold text-slate-900 text-right">
                  {task.office || getUserOffice(user)}
                </dd>
              </div>
            </dl>
          </section>

          {/* 3 Stacked Full-Width Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={startingWork}
              onClick={handleStartAndScroll}
              className="w-full h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm shadow-2xs transition-colors"
            >
              {startingWork ? 'Starting work...' : 'Start work and upload proof'}
            </button>

            <button
              type="button"
              onClick={() => setNavModalOpen(true)}
              className="w-full h-11 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              Navigate to location (Map &amp; GPS)
            </button>

            <button
              type="button"
              onClick={() => setTransferOpen(true)}
              className="w-full h-11 rounded-xl bg-white hover:bg-red-50/70 border border-red-300 text-red-600 font-semibold text-xs sm:text-sm transition-colors"
            >
              Cannot fix, ask admin to transfer
            </button>
          </div>
        </div>
      </div>

      {/* Live Navigation & Directions Modal */}
      <NavigateModal
        task={navModalOpen ? task : null}
        onClose={() => setNavModalOpen(false)}
      />

      {/* Live Camera Capture Modal (Before / After Proof) */}
      <CameraCaptureModal
        open={Boolean(cameraTarget)}
        title={cameraTarget === 'before' ? 'Retake before photo' : 'Take after photo'}
        onCapture={async (dataUrl) => {
          if (cameraTarget === 'before') {
            setBeforePhotoUrl(dataUrl)
            flashBanner('Before photo updated.')
          } else if (cameraTarget === 'after') {
            setAfterPhotoUrl(dataUrl)
            setProofError('')
            try {
              const file = await dataUrlToFile(dataUrl, `after-${Date.now()}.jpg`)
              setAfterPhotoFile(file)
              flashBanner('After photo attached with GPS & timestamp.')
            } catch {
              setProofError('Could not process camera photo. Please try uploading from device.')
            }
          }
        }}
        onClose={() => setCameraTarget(null)}
        onFallbackFile={() => {
          if (cameraTarget === 'before') beforeInputRef.current?.click()
          else afterUploadRef.current?.click()
        }}
      />

      {/* Floating Toast Notification (visible even when scrolled down) */}
      {bannerMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border flex items-center gap-2 ${
            bannerMsg.tone === 'warn'
              ? 'bg-amber-900 text-amber-50 border-amber-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          <span>✓ {bannerMsg.msg}</span>
        </div>
      )}

      {/* Request Transfer Modal */}
      {transferOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setTransferOpen(false)}
        >
          <form
            onSubmit={handleTransferSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
          >
            <h3 className="text-lg font-bold text-slate-900">Ask admin to transfer</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              If this issue belongs to another authority or requires specialist equipment, request a reassignment for {task.id}.
            </p>

            <div className="space-y-3.5">
              <div>
                <label htmlFor="transfer-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                  Recommended authority
                </label>
                <select
                  id="transfer-dept"
                  value={transferDept}
                  onChange={(e) => setTransferDept(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.office}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="transfer-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for transfer
                </label>
                <textarea
                  id="transfer-reason"
                  rows={3}
                  required
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="e.g., Sub-surface water pipe burst underneath the asphalt — requires NWSDB repair first."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                />
              </div>
            </div>

            <div className="flex gap-2.5 mt-5">
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Send transfer request
              </button>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50"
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
