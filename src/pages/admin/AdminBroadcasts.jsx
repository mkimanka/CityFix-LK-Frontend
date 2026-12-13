import { useState } from 'react'
import { PLATFORM_SERVICES, INITIAL_BROADCASTS } from '../../data/superadminWorkflowData.js'

const SERVICE_STYLE = {
  Running: { badge: 'bg-[#dcfce7] text-[#15803d]', dot: 'bg-[#16a34a]' },
  Healthy: { badge: 'bg-[#dcfce7] text-[#15803d]', dot: 'bg-[#16a34a]' },
  Delayed: { badge: 'bg-[#fef3c7] text-[#b45309]', dot: 'bg-[#d97706]' },
}

export default function AdminBroadcasts() {
  const [services, setServices] = useState(PLATFORM_SERVICES)
  const [broadcasts, setBroadcasts] = useState(INITIAL_BROADCASTS)
  const [title, setTitle] = useState('')
  const [audience, setAudience] = useState('All Users (Citizens & Staff)')
  const [channel, setChannel] = useState('In-app banner + Push')
  const [message, setMessage] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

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

  const handleSendBroadcast = (e) => {
    e.preventDefault()
    if (!title.trim()) return
    const nextItem = {
      id: `BC-${100 + broadcasts.length + 1}`,
      title: title.trim(),
      audience,
      channel,
      sentAt: 'Just now',
      status: 'Delivered',
    }
    setBroadcasts((prev) => [nextItem, ...prev])
    setTitle('')
    setMessage('')
    showToast(`Broadcast "${nextItem.title}" sent via ${channel}.`)
  }

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Broadcasts & platform services
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Monitor live microservice health and dispatch system-wide notices across authorities or citizens.
        </p>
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
                  Uptime: <strong className="text-slate-800">{svc.uptime}</strong>
                </span>
                {svc.status === 'Delayed' && (
                  <button
                    type="button"
                    onClick={() => handleFlushQueue(svc.id)}
                    className="text-xs font-semibold text-[#0f766e] hover:text-[#115e59] underline cursor-pointer"
                  >
                    Flush &amp; retry queue
                  </button>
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
                <option>All Users (Citizens &amp; Staff)</option>
                <option>All Municipal Offices</option>
                <option>Field Engineers Only</option>
                <option>Western Province Citizens</option>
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
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write instructions, maintenance window timing, or alert notice..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm py-2.5 rounded-xl shadow-xs transition cursor-pointer"
          >
            Send broadcast now
          </button>
        </form>

        {/* Broadcast History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Recent broadcasts</h2>
            <span className="text-xs text-slate-500">{broadcasts.length} sent</span>
          </div>

          <div className="space-y-3">
            {broadcasts.map((item) => (
              <div
                key={item.id}
                className="border border-slate-100 bg-slate-50/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400">{item.id}</span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900">
                      {item.title}
                    </span>
                  </div>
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
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
