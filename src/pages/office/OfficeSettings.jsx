import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { getUserOffice } from '../../data/departments.js'
import { DEFAULT_OFFICE_SETTINGS } from '../../data/officeWorkflowData.js'
import { fetchCrews } from '../../api/crews.js'

export default function OfficeSettings() {
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const activeDept = outletCtx.dept || user?.dept || 'RDA'
  const activeOffice = outletCtx.office || getUserOffice(user)

  const storageKey = `cityfix_office_settings_${activeDept}_${user?.ward || 'default'}`

  const loadSettings = (deptId) => {
    const fallback = {
      ...(DEFAULT_OFFICE_SETTINGS[deptId] || DEFAULT_OFFICE_SETTINGS.RDA),
      officeName: activeOffice,
      email: user?.email || (DEFAULT_OFFICE_SETTINGS[deptId] || DEFAULT_OFFICE_SETTINGS.RDA).email,
    }
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey))
      return saved ? { ...fallback, ...saved } : fallback
    } catch {
      return fallback
    }
  }

  const [form, setForm] = useState(() => loadSettings(activeDept))
  const [liveCrewCount, setLiveCrewCount] = useState(null)
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    setForm(loadSettings(activeDept))
    setSavedNotice(false)
    let cancelled = false
    fetchCrews()
      .then((rows) => {
        if (cancelled || !Array.isArray(rows)) return
        setLiveCrewCount(rows.length)
        const regions = [...new Set(rows.map((c) => c.region).filter(Boolean))]
        if (regions.length > 0) {
          setForm((prev) => ({
            ...prev,
            officeName: prev.officeName || activeOffice,
            wards: regions.join(', '),
          }))
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [activeDept, activeOffice])

  const handleSave = (e) => {
    e.preventDefault()
    try {
      localStorage.setItem(storageKey, JSON.stringify(form))
    } catch {
      // Ignore storage errors
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 3000)
  }

  const handleReset = () => {
    const defaults = DEFAULT_OFFICE_SETTINGS[activeDept] || DEFAULT_OFFICE_SETTINGS.RDA
    setForm(defaults)
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Ignore storage errors
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Office settings
          </h1>
          {liveCrewCount !== null && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live ({liveCrewCount} crews)
            </span>
          )}
        </div>
        <p className="text-sm text-slate-500 mt-1">
          Configure department contact details, SLA thresholds, and crew dispatch rules for {activeOffice}.
        </p>
      </div>

      {/* Department Profile Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900">
          Department profile
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="off-name" className="text-xs font-semibold text-slate-700">
              Office display name
            </label>
            <input
              id="off-name"
              type="text"
              value={form.officeName}
              onChange={(e) => setForm((f) => ({ ...f, officeName: e.target.value }))}
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="off-hotline" className="text-xs font-semibold text-slate-700">
              Duty hotline
            </label>
            <input
              id="off-hotline"
              type="text"
              value={form.hotline}
              onChange={(e) => setForm((f) => ({ ...f, hotline: e.target.value }))}
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="off-email" className="text-xs font-semibold text-slate-700">
            Dispatch alert email
          </label>
          <input
            id="off-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="off-wards" className="text-xs font-semibold text-slate-700">
            Covered wards &amp; zones
          </label>
          <input
            id="off-wards"
            type="text"
            value={form.wards}
            onChange={(e) => setForm((f) => ({ ...f, wards: e.target.value }))}
            className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          />
        </div>
      </section>

      {/* SLA & Dispatch Rules */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900">
          SLA thresholds &amp; dispatch rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sla-crit" className="text-xs font-semibold text-slate-700">
              Critical SLA (hours)
            </label>
            <input
              id="sla-crit"
              type="number"
              min="1"
              value={form.criticalSlaHours}
              onChange={(e) =>
                setForm((f) => ({ ...f, criticalSlaHours: Number(e.target.value) || 1 }))
              }
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sla-med" className="text-xs font-semibold text-slate-700">
              Medium SLA (hours)
            </label>
            <input
              id="sla-med"
              type="number"
              min="1"
              value={form.mediumSlaHours}
              onChange={(e) =>
                setForm((f) => ({ ...f, mediumSlaHours: Number(e.target.value) || 1 }))
              }
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sla-low" className="text-xs font-semibold text-slate-700">
              Low SLA (hours)
            </label>
            <input
              id="sla-low"
              type="number"
              min="1"
              value={form.lowSlaHours}
              onChange={(e) =>
                setForm((f) => ({ ...f, lowSlaHours: Number(e.target.value) || 1 }))
              }
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.autoAssignByWard}
              onChange={(e) =>
                setForm((f) => ({ ...f, autoAssignByWard: e.target.checked }))
              }
              className="w-4 h-4 rounded accent-[#0f766e]"
            />
            <span>Auto-suggest nearest available crew by ward</span>
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.requireBeforeAfterPhotos}
              onChange={(e) =>
                setForm((f) => ({ ...f, requireBeforeAfterPhotos: e.target.checked }))
              }
              className="w-4 h-4 rounded accent-[#0f766e]"
            />
            <span>Require GPS-stamped before &amp; after photos before closing tickets</span>
          </label>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="h-11 px-5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-semibold shadow-2xs transition-colors"
        >
          Save settings
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="h-11 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
        >
          Reset defaults
        </button>
        {savedNotice && (
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
            ✓ Settings saved
          </span>
        )}
      </div>
    </form>
  )
}
