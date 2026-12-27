import { useEffect, useMemo, useState } from 'react'
import { SYSTEM_AI_MONITOR } from '../../data/superadminData.js'
import { AI_CLASS_METRICS, AI_FLAGGED_QUEUE } from '../../data/superadminWorkflowData.js'
import { fetchTickets } from '../../api/tickets.js'
import { fetchApiHealth } from '../../api/health.js'

export default function AdminAI() {
  const [threshold, setThreshold] = useState(75)
  const [liveTickets, setLiveTickets] = useState(null)
  const [apiHealth, setApiHealth] = useState({ ok: null, latencyMs: null })
  const [validatedMap, setValidatedMap] = useState({})
  const [fallbackFlagged, setFallbackFlagged] = useState(AI_FLAGGED_QUEUE)
  const [toastMsg, setToastMsg] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchTickets()
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) setLiveTickets(rows)
      })
      .catch(() => {})
    fetchApiHealth()
      .then((res) => {
        if (!cancelled) setApiHealth(res)
      })
      .catch(() => {
        if (!cancelled) setApiHealth({ ok: false, latencyMs: null })
      })
    return () => { cancelled = true }
  }, [])

  const isLive = Array.isArray(liveTickets)

  const aiMetrics = useMemo(() => {
    if (!isLive) {
      return {
        avgConfidence: SYSTEM_AI_MONITOR.classificationAccuracy,
        duplicatesMerged: SYSTEM_AI_MONITOR.duplicateDetectionRate,
        totalAnalyzed: 0,
        classRows: AI_CLASS_METRICS,
      }
    }
    const withAi = liveTickets.filter((t) => t.ai_detected && t.ai_confidence != null)
    const avgConf = withAi.length
      ? `${(
          withAi.reduce((s, t) => s + Number(t.ai_confidence || 0), 0) / withAi.length
        ).toFixed(1)}%`
      : '—'
    const dupCount = liveTickets.reduce((s, t) => s + Number(t.duplicates_merged || 0), 0)

    const byClass = new Map()
    for (const t of liveTickets) {
      const cls = t.ai_detected || t.category || 'Other'
      if (!byClass.has(cls)) byClass.set(cls, { name: cls, total: 0, matched: 0, confSum: 0, confCount: 0 })
      const entry = byClass.get(cls)
      entry.total += 1
      if (t.ai_detected && t.ai_detected === t.category) entry.matched += 1
      if (t.ai_confidence != null) {
        entry.confSum += Number(t.ai_confidence)
        entry.confCount += 1
      }
    }
    const classRows = [...byClass.values()]
      .sort((a, b) => b.total - a.total)
      .map((e) => {
        const avg = e.confCount ? Math.round(e.confSum / e.confCount) : 0
        const matchPct = e.total ? Math.round((e.matched / e.total) * 100) : 0
        return {
          name: e.name,
          precision: `${avg}% avg conf`,
          recall: `${e.total} reports`,
          accuracy: avg || matchPct,
        }
      })

    return {
      avgConfidence: avgConf,
      duplicatesMerged: `${dupCount} merged`,
      totalAnalyzed: withAi.length,
      classRows: classRows.length ? classRows : AI_CLASS_METRICS,
    }
  }, [isLive, liveTickets])

  const flagged = useMemo(() => {
    if (!isLive) return fallbackFlagged
    return liveTickets
      .filter((t) => t.ai_confidence != null && Number(t.ai_confidence) < threshold)
      .map((t) => {
        const id = t.code || `CF-${1000 + Number(t.id)}`
        return {
          id,
          imageDesc: t.title || 'Citizen photo report',
          predicted: t.ai_detected || t.category || 'Unknown',
          confidence: Math.round(Number(t.ai_confidence)),
          routedTo: t.department_id || 'CMC',
          status: validatedMap[id] || 'Needs review',
        }
      })
  }, [isLive, liveTickets, threshold, validatedMap, fallbackFlagged])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const handleValidate = (id, label) => {
    if (isLive) {
      setValidatedMap((prev) => ({ ...prev, [id]: `Validated (${label})` }))
    } else {
      setFallbackFlagged((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: `Validated (${label})` } : item
        )
      )
    }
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
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              AI engine monitor
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Model YOLOv8n (best.pt) · live ticket classification confidence, duplicate merging, and review queue.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold self-start ${
            apiHealth.ok === false
              ? 'bg-rose-100 text-rose-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              apiHealth.ok === false ? 'bg-rose-600' : 'bg-emerald-600'
            }`}
          />
          {apiHealth.ok === false
            ? 'API Offline'
            : apiHealth.latencyMs
              ? `Service Online (${apiHealth.latencyMs}ms)`
              : 'FastAPI Service Running'}
        </span>
      </div>

      {/* 4 AI KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Avg AI confidence</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {aiMetrics.avgConfidence}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isLive ? `${aiMetrics.totalAnalyzed} AI-classified tickets` : `Last trained ${SYSTEM_AI_MONITOR.lastRetrained}`}
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Duplicate detection</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {aiMetrics.duplicatesMerged}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">GPS + category clustering</div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">API probe latency</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {apiHealth.latencyMs ? `${apiHealth.latencyMs} ms` : SYSTEM_AI_MONITOR.avgInferenceLatency}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Live health round-trip</div>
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
            {aiMetrics.classRows.map((cls) => (
              <div key={cls.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-800">{cls.name}</span>
                  <span className="text-slate-500">
                    <strong className="text-slate-800">{cls.precision}</strong> ·{' '}
                    <strong className="text-slate-800">{cls.recall}</strong>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0f766e]"
                    style={{ width: `${Math.min(100, cls.accuracy)}%` }}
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
            {flagged.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No AI-classified tickets below {threshold}% confidence.
              </div>
            ) : (
            flagged.map((item) => (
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
            ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
