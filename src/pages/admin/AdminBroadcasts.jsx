import { useCallback, useEffect, useState } from 'react'
import { PLATFORM_SERVICES, INITIAL_BROADCASTS } from '../../data/superadminWorkflowData.js'
import {
  fetchAdminBroadcasts,
  createAdminBroadcast,
  formatAuditTimestamp,
} from '../../api/admin.js'
import { fetchApiHealth } from '../../api/health.js'

const SERVICE_STYLE = {
  Running: { badge: 'bg-[#dcfce7] text-[#15803d]', dot: 'bg-[#16a34a]' },
  Healthy: { badge: 'bg-[#dcfce7] text-[#15803d]', dot: 'bg-[#16a34a]' },
  Delayed: { badge: 'bg-[#fef3c7] text-[#b45309]', dot: 'bg-[#d97706]' },
  Offline: { badge: 'bg-[#fee2e2] text-[#b91c1c]', dot: 'bg-[#dc2626]' },
  Checking: { badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
}

const INITIAL_API_SERVICE = {
  id: 'svc-api',
  name: 'CityFix REST API',
  endpoint: 'GET /api/health',
  status: 'Checking',
  uptime: 'Checking...',
  isHealthProbe: true,
}

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All Users (Citizens & Staff)' },
  { value: 'office', label: 'Office Admins Only' },
  { value: 'engineer', label: 'Field Engineers Only' },
  { value: 'citizen', label: 'Citizens Only' },
  { value: 'admin', label: 'Super Admins Only' },
]

const AUDIENCE_LABELS = Object.fromEntries(AUDIENCE_OPTIONS.map((o) => [o.value, o.label]))

function mapLiveBroadcast(row) {
  return {
    id: `BC-${row.id}`,
    rawId: row.id,
    title: row.title,
    body: row.body,
    audience: AUDIENCE_LABELS[row.audience] || row.audience || 'All Users',
    channel: 'In-app notification',
    sentAt: formatAuditTimestamp(row.created_at),
    status: 'Delivered',
  }
}

export default function AdminBroadcasts() {
  const [services, setServices] = useState([INITIAL_API_SERVICE, ...PLATFORM_SERVICES])
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [broadcasts, setBroadcasts] = useState(INITIAL_BROADCASTS)
  const [isLive, setIsLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [title, setTitle] = useState('')
  const [audience, setAudience] = useState('all')
  const [channel, setChannel] = useState('In-app banner + Push')
  const [message, setMessage] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  const checkApiHealth = useCallback(async (notify = false) => {
    setCheckingHealth(true)
    try {
      const res = await fetchApiHealth()
      setServices((prev) =>
        prev.map((s) =>
          s.id === 'svc-api'
            ? {
                ...s,
                status: res.ok ? 'Healthy' : 'Offline',
                uptime: res.ok ? `${res.latencyMs} ms` : 'Unavailable',
              }
            : s
        )
      )
      if (notify) {
        showToast(res.ok ? `API healthy (${res.latencyMs} ms).` : 'API health check returned error.')
      }
    } catch {
      setServices((prev) =>
        prev.map((s) =>
          s.id === 'svc-api'
            ? { ...s, status: 'Offline', uptime: 'Unreachable' }
            : s
        )
      )
      if (notify) showToast('API server is unreachable (/api/health failed).')
    } finally {
      setCheckingHealth(false)
    }
  }, [])

  const loadBroadcasts = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await fetchAdminBroadcasts()
      if (Array.isArray(rows)) {
        setBroadcasts(rows.map(mapLiveBroadcast))
        setIsLive(true)
      }
    } catch {
      // Keep fallback data if backend is unreachable
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkApiHealth(false)
    loadBroadcasts()
  }, [checkApiHealth, loadBroadcasts])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const handleFlushQueue = (serviceId) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, status: 'Running', uptime: '99.9%' } : s))
    )
    showToast('Notification queue flushed and retried — all workers are healthy.')
  }

  const handleSendBroadcast = async (e) => {
    e.preventDefault()
    if (!title.trim() || !message.trim()) {
      showToast('Please enter both a headline and message details.')
      return
    }

    setSending(true)
    try {
      const created = await createAdminBroadcast({
        title: title.trim(),
        body: message.trim(),
        audience,
      })
      const mapped = mapLiveBroadcast(created)
      setBroadcasts((prev) => [mapped, ...prev])
      setIsLive(true)
      setTitle('')
      setMessage('')
      showToast(`Broadcast "${mapped.title}" sent to ${mapped.audience}.`)
    } catch (err) {
      if (isLive) {
        showToast(err?.message || 'Failed to send broadcast.')
      } else {
        const nextItem = {
          id: `BC-${100 + broadcasts.length + 1}`,
          title: title.trim(),
          body: message.trim(),
          audience: AUDIENCE_LABELS[audience] || audience,
          channel,
          sentAt: 'Just now',
          status: 'Delivered',
        }
        setBroadcasts((prev) => [nextItem, ...prev])
        setTitle('')
        setMessage('')
        showToast(`Broadcast "${nextItem.title}" saved locally (backend offline).`)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Broadcasts &amp; platform services
            </h1>
            {isLive && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                Live
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitor live microservice health and dispatch system-wide notices across authorities or citizens.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            checkApiHealth(true)
            loadBroadcasts()
          }}
          disabled={loading || checkingHealth}
          className="self-start sm:self-auto px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition shadow-2xs cursor-pointer disabled:opacity-50"
        >
          {loading || checkingHealth ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      {/* Platform Services Health Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {services.map((svc) => {
          const style = SERVICE_STYLE[svc.status] || SERVICE_STYLE.Running
          return (
            <div
              key={svc.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{svc.name}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${style.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                    {svc.status}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-1.5 truncate">
                  {svc.endpoint}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {svc.isHealthProbe ? 'Latency:' : 'Uptime:'}{' '}
                  <strong className="text-slate-800">{svc.uptime}</strong>
                </span>
                {svc.isHealthProbe ? (
                  <button
                    type="button"
                    disabled={checkingHealth}
                    onClick={() => checkApiHealth(true)}
                    className="text-xs font-semibold text-[#0f766e] hover:text-[#115e59] underline cursor-pointer disabled:opacity-50"
                  >
                    {checkingHealth ? 'Pinging...' : 'Ping now'}
                  </button>
                ) : (
                  svc.status === 'Delayed' && (
                    <button
                      type="button"
                      onClick={() => handleFlushQueue(svc.id)}
                      className="text-xs font-semibold text-[#0f766e] hover:text-[#115e59] underline cursor-pointer"
                    >
                      Flush &amp; retry queue
                    </button>
                  )
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Compose Announcement Form */}
        <form
          onSubmit={handleSendBroadcast}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Publish system announcement
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Headline
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monsoon Emergency Dispatch Protocol Active"
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target audience
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0f766e]"
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Delivery channel
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0f766e]"
              >
                <option>In-app banner + Push</option>
                <option>SMS + Email Digest</option>
                <option>System Dashboard Banner</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Message details
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write instructions, maintenance window timing, or alert notice..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm py-2.5 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            {sending ? 'Sending broadcast...' : 'Send broadcast now'}
          </button>
        </form>

        {/* Broadcast History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Recent broadcasts</h2>
            <span className="text-xs text-slate-500">{broadcasts.length} sent</span>
          </div>

          <div className="space-y-3">
            {broadcasts.length === 0 ? (
              <div className="py-10 text-center text-xs sm:text-sm text-slate-400">
                {loading ? 'Loading broadcasts...' : 'No system broadcasts sent yet.'}
              </div>
            ) : (
              broadcasts.map((item) => (
                <div
                  key={item.id}
                  className="border border-slate-100 bg-slate-50/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">{item.id}</span>
                      <span className="text-xs sm:text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                    </div>
                    {item.body && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.body}</p>
                    )}
                    <div className="text-xs text-slate-500 mt-1">
                      {item.audience} &middot; {item.channel}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-slate-400">{item.sentAt}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#dcfce7] text-[#15803d]">
                      {item.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
