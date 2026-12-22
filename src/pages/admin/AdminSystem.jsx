import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import {
  SYSTEM_CATEGORIES_SLA,
  SYSTEM_AUDIT_LOGS,
  SYSTEM_AI_MONITOR,
} from '../../data/superadminData.js'
import {
  fetchAdminCategories,
  updateCategorySla,
  fetchAdminAuditLogs,
  formatAuditDetails,
  formatAuditTimestamp,
} from '../../api/admin.js'

function formatHoursToDisplay(hours) {
  const n = Number(hours)
  if (!n || n <= 0) return '—'
  if (n >= 24 && n % 24 === 0) {
    const days = n / 24
    return `${days} day${days > 1 ? 's' : ''}`
  }
  return `${n} hour${n > 1 ? 's' : ''}`
}

function mapLiveCategory(row) {
  const sla = row.sla || {}
  const cHours = Number(sla.Critical) || 24
  const hHours = Number(sla.High) || 48
  const mHours = Number(sla.Medium) || 72
  const lHours = Number(sla.Low) || 120
  return {
    id: row.id,
    name: row.name,
    routedTo: row.department_id || 'RDA',
    criticalHours: cHours,
    criticalSLA: formatHoursToDisplay(cHours),
    highHours: hHours,
    highSLA: formatHoursToDisplay(hHours),
    mediumHours: mHours,
    mediumSLA: formatHoursToDisplay(mHours),
    lowHours: lHours,
    lowSLA: formatHoursToDisplay(lHours),
    warningAt: '80% of SLA time',
    status: 'On',
    activeForCitizens: true,
    isLive: true,
  }
}

const FALLBACK_CATEGORIES = SYSTEM_CATEGORIES_SLA.map((c) => ({
  ...c,
  highHours: c.highHours || Math.max(24, Math.round(((c.criticalHours || 24) + (c.mediumHours || 72)) / 2)),
  highSLA: formatHoursToDisplay(
    c.highHours || Math.max(24, Math.round(((c.criticalHours || 24) + (c.mediumHours || 72)) / 2))
  ),
  isLive: false,
}))

export default function AdminSystem() {
  const [activeTab, setActiveTab] = useState('categories') // 'categories' | 'audit_logs' | 'ai_monitor'
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES)
  const [isCategoriesLive, setIsCategoriesLive] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [savingSla, setSavingSla] = useState(false)

  const [auditLogs, setAuditLogs] = useState(SYSTEM_AUDIT_LOGS)
  const [isLogsLive, setIsLogsLive] = useState(false)
  const [loadingLogs, setLoadingLogs] = useState(false)

  const [selectedCatId, setSelectedCatId] = useState(FALLBACK_CATEGORIES[0]?.id || 'cat-1')
  const [searchFilter, setSearchFilter] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  // Current category being edited
  const selectedCat = useMemo(() => {
    return categories.find((c) => c.id === selectedCatId) || categories[0]
  }, [categories, selectedCatId])

  // Form states initialized with selected category
  const [catName, setCatName] = useState(selectedCat.name)
  const [routedAuthority, setRoutedAuthority] = useState(selectedCat.routedTo)
  const [criticalHours, setCriticalHours] = useState(selectedCat.criticalHours)
  const [highHours, setHighHours] = useState(selectedCat.highHours)
  const [mediumHours, setMediumHours] = useState(selectedCat.mediumHours)
  const [lowHours, setLowHours] = useState(selectedCat.lowHours)
  const [warningAt, setWarningAt] = useState(selectedCat.warningAt)
  const [isActiveCitizen, setIsActiveCitizen] = useState(selectedCat.activeForCitizens)
  const [isCreatingNew, setIsCreatingNew] = useState(false)

  const formRef = useRef(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const syncFormWithCategory = useCallback((cat) => {
    if (!cat) return
    setSelectedCatId(cat.id)
    setIsCreatingNew(false)
    setCatName(cat.name)
    setRoutedAuthority(cat.routedTo)
    setCriticalHours(cat.criticalHours)
    setHighHours(cat.highHours)
    setMediumHours(cat.mediumHours)
    setLowHours(cat.lowHours)
    setWarningAt(cat.warningAt || '80% of SLA time')
    setIsActiveCitizen(cat.activeForCitizens !== false)
  }, [])

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true)
    try {
      const rows = await fetchAdminCategories()
      if (Array.isArray(rows) && rows.length > 0) {
        const mapped = rows.map(mapLiveCategory)
        setCategories(mapped)
        setIsCategoriesLive(true)
        syncFormWithCategory(mapped[0])
      }
    } catch {
      // Keep fallback data if backend is unreachable
    } finally {
      setLoadingCategories(false)
    }
  }, [syncFormWithCategory])

  const loadAuditLogs = useCallback(async () => {
    setLoadingLogs(true)
    try {
      const rows = await fetchAdminAuditLogs()
      if (Array.isArray(rows)) {
        const mapped = rows.map((row) => {
          const detailsStr = formatAuditDetails(row.details)
          return {
            id: row.id,
            event: row.action || 'Event',
            actor: row.actor || 'System',
            role: row.role || 'system',
            target: detailsStr ? `${row.target || '—'} (${detailsStr})` : row.target || '—',
            time: formatAuditTimestamp(row.created_at),
            ip: row.role ? row.role.toUpperCase() : 'SYSTEM',
          }
        })
        setAuditLogs(mapped)
        setIsLogsLive(true)
      }
    } catch {
      // Keep fallback data if backend is unreachable
    } finally {
      setLoadingLogs(false)
    }
  }, [])

  useEffect(() => {
    loadCategories()
    loadAuditLogs()
  }, [loadCategories, loadAuditLogs])

  useEffect(() => {
    if (activeTab === 'audit_logs') {
      loadAuditLogs()
    }
  }, [activeTab, loadAuditLogs])

  // Load a category into the edit form
  const handleSelectCategoryToEdit = (cat) => {
    syncFormWithCategory(cat)
  }

  // Trigger Add Category Form
  const handleAddNewCategory = () => {
    setIsCreatingNew(true)
    setCatName('')
    setRoutedAuthority('RDA')
    setCriticalHours(24)
    setHighHours(48)
    setMediumHours(72)
    setLowHours(168)
    setWarningAt('80% of SLA time')
    setIsActiveCitizen(true)
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth' })
      const firstInput = formRef.current.querySelector('input')
      if (firstInput) firstInput.focus()
    }
  }

  // Handle Save Changes
  const handleSaveCategory = async (e) => {
    e.preventDefault()
    if (!catName.trim()) return

    const cHours = Number(criticalHours)
    const hHours = Number(highHours)
    const mHours = Number(mediumHours)
    const lHours = Number(lowHours)

    if (!(cHours > 0) || !(hHours > 0) || !(mHours > 0) || !(lHours > 0)) {
      showToast('All SLA hour values must be greater than 0.')
      return
    }

    if (isCreatingNew) {
      const newCat = {
        id: `cat-${Date.now()}`,
        name: catName.trim(),
        routedTo: routedAuthority,
        criticalSLA: formatHoursToDisplay(cHours),
        criticalHours: cHours,
        highSLA: formatHoursToDisplay(hHours),
        highHours: hHours,
        mediumSLA: formatHoursToDisplay(mHours),
        mediumHours: mHours,
        lowSLA: formatHoursToDisplay(lHours),
        lowHours: lHours,
        warningAt: warningAt,
        status: isActiveCitizen ? 'On' : 'Off',
        activeForCitizens: isActiveCitizen,
        isLive: false,
      }
      setCategories((prev) => [...prev, newCat])
      setSelectedCatId(newCat.id)
      setIsCreatingNew(false)
      showToast(`Added new category "${newCat.name}" locally.`)
      return
    }

    if (selectedCat?.isLive) {
      const updates = []
      if (cHours !== selectedCat.criticalHours) updates.push({ priority: 'Critical', hours: cHours })
      if (hHours !== selectedCat.highHours) updates.push({ priority: 'High', hours: hHours })
      if (mHours !== selectedCat.mediumHours) updates.push({ priority: 'Medium', hours: mHours })
      if (lHours !== selectedCat.lowHours) updates.push({ priority: 'Low', hours: lHours })

      if (updates.length === 0) {
        // Save all 4 priorities so clicking Save always confirms against the backend
        updates.push(
          { priority: 'Critical', hours: cHours },
          { priority: 'High', hours: hHours },
          { priority: 'Medium', hours: mHours },
          { priority: 'Low', hours: lHours }
        )
      }

      setSavingSla(true)
      try {
        await Promise.all(
          updates.map((u) => updateCategorySla(selectedCat.id, u))
        )
        setCategories((prev) =>
          prev.map((c) =>
            c.id === selectedCat.id
              ? {
                  ...c,
                  criticalSLA: formatHoursToDisplay(cHours),
                  criticalHours: cHours,
                  highSLA: formatHoursToDisplay(hHours),
                  highHours: hHours,
                  mediumSLA: formatHoursToDisplay(mHours),
                  mediumHours: mHours,
                  lowSLA: formatHoursToDisplay(lHours),
                  lowHours: lHours,
                  warningAt,
                }
              : c
          )
        )
        showToast(`Saved SLA deadlines for "${selectedCat.name}" (${updates.map((u) => u.priority).join(', ')}).`)
        loadAuditLogs()
      } catch (err) {
        showToast(err?.message || 'Failed to update SLA rules.')
      } finally {
        setSavingSla(false)
      }
      return
    }

    setCategories((prev) =>
      prev.map((c) =>
        c.id === selectedCatId
          ? {
              ...c,
              name: catName.trim(),
              routedTo: routedAuthority,
              criticalSLA: formatHoursToDisplay(cHours),
              criticalHours: cHours,
              highSLA: formatHoursToDisplay(hHours),
              highHours: hHours,
              mediumSLA: formatHoursToDisplay(mHours),
              mediumHours: mHours,
              lowSLA: formatHoursToDisplay(lHours),
              lowHours: lHours,
              warningAt: warningAt,
              status: isActiveCitizen ? 'On' : 'Off',
              activeForCitizens: isActiveCitizen,
            }
          : c
      )
    )
    showToast(`Saved SLA settings for "${catName.trim()}" successfully.`)
  }

  // Filtered categories by search
  const filteredCategories = categories.filter((c) => {
    if (!searchFilter.trim()) return true
    const q = searchFilter.toLowerCase()
    return c.name.toLowerCase().includes(q) || c.routedTo.toLowerCase().includes(q)
  })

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

      {/* System Navigation Tabs matching mockup */}
      <div className="flex items-center gap-2 max-w-full overflow-x-auto scrollbar-none">
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`whitespace-nowrap px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'categories'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            Categories and SLA
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit_logs')}
            className={`whitespace-nowrap px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'audit_logs'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            Audit logs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai_monitor')}
            className={`whitespace-nowrap px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              activeTab === 'ai_monitor'
                ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            AI monitor
          </button>
        </div>
      </div>

      {/* TAB 1: Categories and SLA matching mockup */}
      {activeTab === 'categories' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Categories and SLA
                </h1>
                {isCategoriesLive && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                    Live
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Issue categories, the office that handles each one, and how fast it must be resolved.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={loadCategories}
                disabled={loadingCategories}
                className="px-3.5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {loadingCategories ? 'Loading...' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={handleAddNewCategory}
                className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer"
              >
                Add category
              </button>
            </div>
          </div>

          {/* Main Two-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Categories and SLA Table Card */}
            <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-3">
                <input
                  type="search"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter categories by name or authority..."
                  className="w-full sm:max-w-xs border border-slate-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25"
                />
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  {filteredCategories.length} categories
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Routed to</th>
                      <th className="py-3 px-4 font-semibold">Critical</th>
                      <th className="py-3 px-4 font-semibold">High</th>
                      <th className="py-3 px-4 font-semibold">Medium</th>
                      <th className="py-3 px-4 font-semibold">Low</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCategories.map((cat) => {
                      const isSelected = selectedCatId === cat.id && !isCreatingNew

                      return (
                        <tr
                          key={cat.id}
                          className={`transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-teal-50/50 hover:bg-teal-50/70'
                              : 'hover:bg-slate-50/80'
                          }`}
                          onClick={() => handleSelectCategoryToEdit(cat)}
                        >
                          {/* Category Name */}
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {cat.name}
                          </td>

                          {/* Routed to */}
                          <td className="py-3 px-4 text-slate-700 font-medium">
                            {cat.routedTo}
                          </td>

                          {/* Critical SLA */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {cat.criticalSLA}
                          </td>

                          {/* High SLA */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {cat.highSLA}
                          </td>

                          {/* Medium SLA */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {cat.mediumSLA}
                          </td>

                          {/* Low SLA */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {cat.lowSLA}
                          </td>

                          {/* Status Pill matching mockup */}
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                cat.status === 'On'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {cat.status}
                            </span>
                          </td>

                          {/* Edit Action */}
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleSelectCategoryToEdit(cat)
                              }}
                              className="text-xs font-semibold text-slate-600 hover:text-[#0f766e] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Column: "Edit category: [Name]" Form Card matching mockup */}
            <div
              ref={formRef}
              className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
            >
              <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4">
                {isCreatingNew ? 'Add new category' : `Edit category: ${selectedCat.name}`}
              </h2>

              <form onSubmit={handleSaveCategory} className="space-y-4">
                {/* Category name */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Category name
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    disabled={!isCreatingNew && selectedCat?.isLive}
                    placeholder="Pothole"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Routed to authority */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Routed to authority
                  </label>
                  <select
                    value={routedAuthority}
                    onChange={(e) => setRoutedAuthority(e.target.value)}
                    disabled={!isCreatingNew && selectedCat?.isLive}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    <option value="RDA">RDA</option>
                    <option value="NWSDB">NWSDB</option>
                    <option value="CEB">CEB</option>
                    <option value="CMC">CMC</option>
                    <option value="Municipal and Urban Councils">
                      Municipal and Urban Councils
                    </option>
                  </select>
                </div>

                {/* Resolution deadline (SLA) Section matching mockup */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-2">
                    Resolution deadline (SLA)
                  </label>

                  <div className="space-y-2.5">
                    {/* Critical */}
                    <div className="flex items-center gap-3">
                      <span className="w-20 px-3 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-700 text-center">
                        Critical
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={criticalHours}
                        onChange={(e) => setCriticalHours(e.target.value)}
                        className="w-20 border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-center font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                      />
                      <span className="text-xs text-slate-500 font-medium">hours</span>
                    </div>

                    {/* High */}
                    <div className="flex items-center gap-3">
                      <span className="w-20 px-3 py-1 rounded-lg text-xs font-bold bg-orange-100 text-orange-800 text-center">
                        High
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={highHours}
                        onChange={(e) => setHighHours(e.target.value)}
                        className="w-20 border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-center font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                      />
                      <span className="text-xs text-slate-500 font-medium">hours</span>
                    </div>

                    {/* Medium */}
                    <div className="flex items-center gap-3">
                      <span className="w-20 px-3 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 text-center">
                        Medium
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={mediumHours}
                        onChange={(e) => setMediumHours(e.target.value)}
                        className="w-20 border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-center font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                      />
                      <span className="text-xs text-slate-500 font-medium">hours</span>
                    </div>

                    {/* Low */}
                    <div className="flex items-center gap-3">
                      <span className="w-20 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 text-center">
                        Low
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={lowHours}
                        onChange={(e) => setLowHours(e.target.value)}
                        className="w-20 border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-center font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                      />
                      <span className="text-xs text-slate-500 font-medium">hours</span>
                    </div>
                  </div>
                </div>

                {/* Send warning at */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Send warning at
                  </label>
                  <select
                    value={warningAt}
                    onChange={(e) => setWarningAt(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer"
                  >
                    <option value="80% of SLA time">80% of SLA time</option>
                    <option value="75% of SLA time">75% of SLA time</option>
                    <option value="90% of SLA time">90% of SLA time</option>
                  </select>
                </div>

                {/* Category is active for citizens Checkbox */}
                <div className="pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActiveCitizen}
                      onChange={(e) => setIsActiveCitizen(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e]"
                    />
                    <span className="text-xs font-medium text-slate-700">
                      Category is active for citizens
                    </span>
                  </label>
                </div>

                {/* Buttons: Save changes & Cancel matching mockup */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingSla}
                    className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer disabled:opacity-60"
                  >
                    {savingSla ? 'Saving...' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectCategoryToEdit(selectedCat)}
                    className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Audit Logs */}
      {activeTab === 'audit_logs' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  System Audit Logs
                </h1>
                {isLogsLive && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                    Live
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Immutable ledger of privileged actions, SLA triggers, and administrative overrides.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAuditLogs}
              disabled={loadingLogs}
              className="self-start sm:self-auto px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {loadingLogs ? 'Refreshing...' : 'Refresh logs'}
            </button>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                    <th className="py-3 px-4 font-semibold">Event</th>
                    <th className="py-3 px-4 font-semibold">Actor</th>
                    <th className="py-3 px-4 font-semibold">Target & Details</th>
                    <th className="py-3 px-4 font-semibold">Timestamp</th>
                    <th className="py-3 px-4 font-semibold text-right">
                      {isLogsLive ? 'Role' : 'IP Address'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No audit log entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {log.event}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {log.actor}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {log.target}
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {log.time}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-400 text-xs">
                          {log.ip}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI Monitor */}
      {activeTab === 'ai_monitor' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              AI Vision & Classifier Monitor
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Real-time performance metrics and inference verification for the multi-label civic issue model.
            </p>
          </div>

          {/* Model Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Classification Accuracy</span>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                {SYSTEM_AI_MONITOR.classificationAccuracy}
              </div>
            </div>
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Duplicate Detection Rate</span>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                {SYSTEM_AI_MONITOR.duplicateDetectionRate}
              </div>
            </div>
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Inference Latency</span>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                {SYSTEM_AI_MONITOR.avgInferenceLatency}
              </div>
            </div>
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Active Model</span>
              <div className="text-lg sm:text-xl font-bold text-[#0f766e] mt-1.5 truncate">
                {SYSTEM_AI_MONITOR.modelName}
              </div>
            </div>
          </div>

          {/* Recent Inferences Table */}
          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900 text-sm">
              Recent AI Inferences
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                    <th className="py-3 px-4 font-semibold">Inference ID</th>
                    <th className="py-3 px-4 font-semibold">Input Feature</th>
                    <th className="py-3 px-4 font-semibold">Predicted Category</th>
                    <th className="py-3 px-4 font-semibold">Confidence</th>
                    <th className="py-3 px-4 font-semibold text-right">Human Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SYSTEM_AI_MONITOR.recentInferences.map((inf) => (
                    <tr key={inf.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#0f766e] whitespace-nowrap">{inf.id}</td>
                      <td className="py-3 px-4 text-slate-700">{inf.image}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">{inf.predicted}</td>
                      <td className="py-3 px-4 font-bold text-slate-700 whitespace-nowrap">{inf.confidence}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          Verified
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
