import { useState, useMemo, useRef } from 'react'
import {
  SYSTEM_CATEGORIES_SLA,
  SYSTEM_AUDIT_LOGS,
  SYSTEM_AI_MONITOR,
} from '../../data/superadminData.js'

function formatHoursToDisplay(hours) {
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24
    return `${days} day${days > 1 ? 's' : ''}`
  }
  return `${hours} hour${hours > 1 ? 's' : ''}`
}

export default function AdminSystem() {
  const [activeTab, setActiveTab] = useState('categories') // 'categories' | 'audit_logs' | 'ai_monitor'
  const [categories, setCategories] = useState(SYSTEM_CATEGORIES_SLA)
  const [selectedCatId, setSelectedCatId] = useState('cat-1') // Pothole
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

  // Load a category into the edit form
  const handleSelectCategoryToEdit = (cat) => {
    setSelectedCatId(cat.id)
    setIsCreatingNew(false)
    setCatName(cat.name)
    setRoutedAuthority(cat.routedTo)
    setCriticalHours(cat.criticalHours)
    setMediumHours(cat.mediumHours)
    setLowHours(cat.lowHours)
    setWarningAt(cat.warningAt)
    setIsActiveCitizen(cat.activeForCitizens)
  }

  // Trigger Add Category Form
  const handleAddNewCategory = () => {
    setIsCreatingNew(true)
    setCatName('')
    setRoutedAuthority('RDA')
    setCriticalHours(24)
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
  const handleSaveCategory = (e) => {
    e.preventDefault()
    if (!catName.trim()) return

    const cHours = Number(criticalHours) || 24
    const mHours = Number(mediumHours) || 72
    const lHours = Number(lowHours) || 168

    if (isCreatingNew) {
      const newCat = {
        id: `cat-${Date.now()}`,
        name: catName.trim(),
        routedTo: routedAuthority,
        criticalSLA: formatHoursToDisplay(cHours),
        criticalHours: cHours,
        mediumSLA: formatHoursToDisplay(mHours),
        mediumHours: mHours,
        lowSLA: formatHoursToDisplay(lHours),
        lowHours: lHours,
        warningAt: warningAt,
        status: isActiveCitizen ? 'On' : 'Off',
        activeForCitizens: isActiveCitizen,
      }
      setCategories((prev) => [...prev, newCat])
      setSelectedCatId(newCat.id)
      setIsCreatingNew(false)
      showToast(`Added new category "${newCat.name}" successfully.`)
    } else {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === selectedCatId
            ? {
                ...c,
                name: catName.trim(),
                routedTo: routedAuthority,
                criticalSLA: formatHoursToDisplay(cHours),
                criticalHours: cHours,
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
      <div className="flex items-center gap-2">
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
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
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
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
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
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
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Categories and SLA
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Issue categories, the office that handles each one, and how fast it must be resolved.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddNewCategory}
              className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              Add category
            </button>
          </div>

          {/* Main Two-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Categories and SLA Table Card */}
            <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Routed to</th>
                      <th className="py-3 px-4 font-semibold">Critical SLA</th>
                      <th className="py-3 px-4 font-semibold">Medium SLA</th>
                      <th className="py-3 px-4 font-semibold">Low SLA</th>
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
                    placeholder="Pothole"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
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
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer"
                  >
                    <option value="RDA">RDA</option>
                    <option value="NWSDB">NWSDB</option>
                    <option value="CEB">CEB</option>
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
                    className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
                  >
                    Save changes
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
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              System Audit Logs
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Immutable ledger of privileged actions, SLA triggers, and administrative overrides.
            </p>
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
                    <th className="py-3 px-4 font-semibold text-right">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SYSTEM_AUDIT_LOGS.map((log) => (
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
                  ))}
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
                    <td className="py-3 px-4 font-mono font-bold text-[#0f766e]">{inf.id}</td>
                    <td className="py-3 px-4 text-slate-700">{inf.image}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{inf.predicted}</td>
                    <td className="py-3 px-4 font-bold text-slate-700">{inf.confidence}</td>
                    <td className="py-3 px-4 text-right">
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
      )}
    </div>
  )
}
