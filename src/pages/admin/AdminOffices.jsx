import { useState, useRef } from 'react'
import { SUPERADMIN_OFFICES } from '../../data/superadminData.js'

const ALL_CATEGORY_OPTIONS = [
  'Pothole',
  'Road damage',
  'Water leak',
  'Pipe burst',
  'Electrical hazard',
  'Streetlight',
  'Garbage',
  'Drains',
  'Fallen tree',
]

export default function AdminOffices() {
  const [offices, setOffices] = useState(SUPERADMIN_OFFICES)
  const [step, setStep] = useState(1) // 1: Details, 2: Categories, 3: Admin
  const [searchFilter, setSearchFilter] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  // Step 1 Details Form State
  const [officeName, setOfficeName] = useState('')
  const [parentAuthority, setParentAuthority] = useState('CEB')
  const [region, setRegion] = useState('Western Province, Gampaha')

  // Step 2 Categories State
  const [selectedCategories, setSelectedCategories] = useState([
    'Electrical hazard',
    'Streetlight',
  ])

  // Step 3 Admin State
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPhone, setAdminPhone] = useState('')

  const wizardRef = useRef(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    )
  }

  // Handle Complete Onboarding
  const handleCompleteOnboarding = (e) => {
    e.preventDefault()
    if (!officeName.trim()) {
      setStep(1)
      return
    }

    const newOffice = {
      id: `off-${Date.now()}`,
      name: officeName.trim(),
      parent: parentAuthority,
      isParent: false,
      categories: selectedCategories.length > 0 ? selectedCategories : ['Other'],
      admin: adminName.trim() || 'Admin Assigned',
      engineers: 0,
      active: 'On',
    }

    // Insert under its parent authority
    setOffices((prev) => {
      const parentIndex = prev.findIndex(
        (o) => o.isParent && o.name.toLowerCase().includes(parentAuthority.toLowerCase())
      )
      if (parentIndex !== -1) {
        const next = [...prev]
        next.splice(parentIndex + 1, 0, newOffice)
        return next
      }
      return [...prev, newOffice]
    })

    // Reset wizard
    setStep(1)
    setOfficeName('')
    setAdminName('')
    setAdminEmail('')
    setAdminPhone('')
    showToast(`Onboarded ${newOffice.name} successfully.`)
  }

  // Filtered offices by search keyword
  const filteredOffices = offices.filter((o) => {
    if (!searchFilter.trim()) return true
    const q = searchFilter.toLowerCase()
    return (
      o.name.toLowerCase().includes(q) ||
      o.admin.toLowerCase().includes(q) ||
      o.categories.some((c) => c.toLowerCase().includes(q))
    )
  })

  const scrollToWizard = () => {
    if (wizardRef.current) {
      wizardRef.current.scrollIntoView({ behavior: 'smooth' })
      const firstInput = wizardRef.current.querySelector('input')
      if (firstInput) firstInput.focus()
    }
  }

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

      {/* Page Header: Title, Subtitle, and Onboard new office button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Offices
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Authorities and their regional offices. Each office has its own admin account.
          </p>
        </div>

        <button
          type="button"
          onClick={scrollToWizard}
          className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          Onboard new office
        </button>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Offices Hierarchy Table */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                  <th className="py-3 px-4 font-semibold">Office</th>
                  <th className="py-3 px-4 font-semibold">Categories handled</th>
                  <th className="py-3 px-4 font-semibold">Admin</th>
                  <th className="py-3 px-4 font-semibold">Engineers</th>
                  <th className="py-3 px-4 font-semibold text-right">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOffices.map((office) => {
                  const isParent = office.isParent

                  return (
                    <tr
                      key={office.id}
                      className={`transition-colors ${
                        isParent
                          ? 'bg-slate-50/40 font-bold hover:bg-slate-100/50'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Office Name (Parent vs Indented Child) */}
                      <td className="py-3 px-4">
                        <span
                          className={`block truncate ${
                            isParent
                              ? 'font-bold text-slate-900 text-sm'
                              : 'pl-4 sm:pl-6 text-slate-700 font-medium'
                          }`}
                        >
                          {office.name}
                        </span>
                      </td>

                      {/* Categories Handled Pills */}
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[240px]">
                          {office.categories.map((cat) => (
                            <span
                              key={cat}
                              className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 whitespace-nowrap"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Admin Name / Info */}
                      <td
                        className={`py-3 px-4 ${
                          office.admin === 'Not assigned'
                            ? 'text-slate-400 italic'
                            : 'text-slate-800 font-medium'
                        }`}
                      >
                        {office.admin}
                      </td>

                      {/* Engineers Count */}
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {office.engineers}
                      </td>

                      {/* Active Status Pill matching mockup */}
                      <td className="py-3 px-4 text-right">
                        {isParent ? (
                          <span className="text-xs font-semibold text-slate-600">
                            {office.active}
                          </span>
                        ) : office.active === 'On' ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                            On
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">
                            Off
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: "Onboard new office" Wizard Card matching mockup */}
        <div
          ref={wizardRef}
          className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
        >
          <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4">
            Onboard new office
          </h2>

          {/* Wizard Steps Bar matching mockup */}
          <div className="flex items-center gap-1.5 mb-5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                step === 1
                  ? 'bg-[#0f766e] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              1. Details
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                step === 2
                  ? 'bg-[#0f766e] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              2. Categories
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                step === 3
                  ? 'bg-[#0f766e] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              3. Admin
            </button>
          </div>

          {/* Step 1: Details */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Office Name */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Office name
                </label>
                <input
                  type="text"
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                  placeholder="For example: CEB Gampaha Area"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>

              {/* Parent Authority */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Parent authority
                </label>
                <select
                  value={parentAuthority}
                  onChange={(e) => setParentAuthority(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer"
                >
                  <option value="CEB">CEB</option>
                  <option value="RDA">RDA</option>
                  <option value="NWSDB">NWSDB</option>
                  <option value="Municipal and Urban Councils">
                    Municipal and Urban Councils
                  </option>
                </select>
              </div>

              {/* Region */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Region
                </label>
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="e.g. Western Province, Gampaha"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>

              {/* Buttons: Cancel & Next */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOfficeName('')
                    setRegion('Western Province, Gampaha')
                  }}
                  className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Categories */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <p className="text-xs text-slate-500">
                Select the civic issues and ticket categories this office will handle.
              </p>

              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                {ALL_CATEGORY_OPTIONS.map((cat) => (
                  <label
                    key={cat}
                    className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-white transition"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e]"
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>

              {/* Buttons: Back & Next */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Admin Account */}
          {step === 3 && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-4 animate-in fade-in duration-150">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Office admin name
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="e.g. K. Wickramasinghe"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Admin email address
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin.gampaha@ceb.lk"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer whitespace-nowrap"
                >
                  Complete Onboard
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
