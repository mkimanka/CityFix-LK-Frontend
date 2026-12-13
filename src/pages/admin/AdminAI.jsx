import { useState } from 'react'
import { SYSTEM_AI_MONITOR } from '../../data/superadminData.js'
import { AI_CLASS_METRICS, AI_FLAGGED_QUEUE } from '../../data/superadminWorkflowData.js'

export default function AdminAI() {
  const [threshold, setThreshold] = useState(75)
  const [flagged, setFlagged] = useState(AI_FLAGGED_QUEUE)
  const [toastMsg, setToastMsg] = useState(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const handleValidate = (id, label) => {
    setFlagged((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: `Validated (${label})` } : item
      )
    )
    showToast(`Inference ${id} confirmed as ${label} and added to retraining set.`)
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
            AI engine monitor
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Model {SYSTEM_AI_MONITOR.modelName} · YOLOv8 classification accuracy, latency, and human-in-the-loop review.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold self-start">
          <span className="w-2 h-2 rounded-full bg-emerald-600" />
          FastAPI Service Running
        </span>
      </div>

      {/* 4 AI KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Classification accuracy</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {SYSTEM_AI_MONITOR.classificationAccuracy}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Last trained {SYSTEM_AI_MONITOR.lastRetrained}
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Duplicate detection</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {SYSTEM_AI_MONITOR.duplicateDetectionRate}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">GPS + category clustering</div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Avg inference latency</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {SYSTEM_AI_MONITOR.avgInferenceLatency}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Per citizen photo</div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Auto-route threshold</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#0f766e] mt-1">
            {threshold}%
          </div>
          <input
            type="range"
            min="50"
            max="95"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full accent-[#0f766e] mt-2"
            aria-label="Confidence threshold"
          />
        </div>
      </div>

      {/* Per-Class Accuracy + Flagged Low-Confidence Detections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Per-class model metrics
          </h2>
          <div className="space-y-3.5">
            {AI_CLASS_METRICS.map((cls) => (
              <div key={cls.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{cls.name}</span>
                  <span className="text-slate-500">
                    P: <strong className="text-slate-800">{cls.precision}</strong> · R:{' '}
                    <strong className="text-slate-800">{cls.recall}</strong>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0f766e]"
                    style={{ width: `${cls.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Low-confidence queue (&lt; {threshold}%)
            </h2>
            <span className="text-xs text-slate-500">Human-in-the-loop retraining</span>
          </div>

          <div className="divide-y divide-slate-100">
            {flagged.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {item.id} · {item.imageDesc}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Predicted: <strong className="text-slate-800">{item.predicted}</strong> ({item.confidence}%) → {item.routedTo}
                  </div>
                </div>

                {item.status === 'Needs review' ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleValidate(item.id, item.predicted)}
                      className="px-3 py-1.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                    >
                      Confirm label
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 shrink-0 self-start sm:self-auto">
                    {item.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
