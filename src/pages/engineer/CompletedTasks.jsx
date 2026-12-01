import { useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENT_COMPLETED_TASKS } from '../../data/engineerTasks.js'

const STATUS_STYLE = {
  'Awaiting verification': 'bg-amber-100 text-amber-800',
  Verified: 'bg-emerald-100 text-emerald-700',
}

export default function CompletedTasks() {
  const { user } = useAuth()
  const deptId = user?.dept || 'RDA'
  const jobs = DEPARTMENT_COMPLETED_TASKS[deptId] || DEPARTMENT_COMPLETED_TASKS.RDA
  const [selectedJob, setSelectedJob] = useState(null)

  const verifiedCount = jobs.filter((j) => j.status === 'Verified').length
  const waitingCount = jobs.filter((j) => j.status === 'Awaiting verification').length

  return (
    <div className="flex flex-col">
      {/* Page Title & Subtitle */}
      <div className="mb-5">
        <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
          Completed
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Jobs you finished in the last 7 days. {verifiedCount} {verifiedCount === 1 ? 'is' : 'are'} verified, {waitingCount} {waitingCount === 1 ? 'is' : 'are'} waiting for the office.
        </p>
      </div>

      {/* Completed Job Cards Stack */}
      <div className="flex flex-col gap-3.5">
        {jobs.map((job) => (
          <div
            key={job.id}
            onClick={() => setSelectedJob(job)}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors cursor-pointer group"
          >
            {/* Left: After Photo Placeholder + Job Details */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="w-16 h-16 rounded-xl bg-[#cbd5e1]/85 shrink-0 flex items-center justify-center text-center px-1.5 text-[11px] font-medium text-slate-700 leading-tight">
                After photo
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#0f766e] transition-colors leading-snug">
                  {job.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {job.id} · {job.category} · Completed {job.completedAt}
                </p>
              </div>
            </div>

            {/* Right: Verification Status Pill */}
            <div className="shrink-0 pl-20 sm:pl-0">
              <span
                className={`inline-block px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                  STATUS_STYLE[job.status] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {job.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Proof & Verification Detail Modal */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSelectedJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-400">
                  {selectedJob.id} · {selectedJob.category}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5 leading-snug">
                  {selectedJob.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Completed {selectedJob.completedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 shrink-0"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-3">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                  STATUS_STYLE[selectedJob.status] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedJob.status}
              </span>
            </div>

            {/* Before & After Photo Boxes */}
            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="h-32 rounded-xl bg-[#cbd5e1]/80 flex items-center justify-center text-xs font-medium text-slate-700">
                Before photo
              </div>
              <div className="h-32 rounded-xl bg-[#cbd5e1]/80 flex items-center justify-center text-xs font-medium text-slate-700">
                After photo
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-xs space-y-2">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 font-medium">Address</span>
                <span className="font-semibold text-slate-800 text-right">{selectedJob.address}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 font-medium">GPS stamp</span>
                <span className="font-semibold text-slate-800">{selectedJob.coords}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 font-medium">Verification</span>
                <span className="font-semibold text-slate-800 text-right">
                  {selectedJob.verifiedBy || 'Pending office review'}
                </span>
              </div>
            </div>

            <div className="mt-3 text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">Work notes: </span>
              {selectedJob.workNotes}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="h-10 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
