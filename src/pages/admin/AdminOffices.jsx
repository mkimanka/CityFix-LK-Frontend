import { useState, useRef, useEffect, useCallback } from 'react'
import { SUPERADMIN_OFFICES } from '../../data/superadminData.js'
import {
  fetchAdminOffices,
  updateAdminOffice,
  fetchAdminCategories,
} from '../../api/admin.js'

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

const DEPT_LABELS = {
  RDA: 'RDA (Road Development Authority)',
  NWSDB: 'NWSDB (Water & Drainage Board)',
  CEB: 'CEB (Ceylon Electricity Board)',
  CMC: 'CMC (Municipal Council)',
}

const DEFAULT_DEPT_CATEGORIES = {
  RDA: ['Pothole', 'Road damage'],
  NWSDB: ['Water leak', 'Pipe burst'],
  CEB: ['Electrical hazard', 'Streetlight'],
  CMC: ['Garbage', 'Drains', 'Fallen tree'],
}

function buildHierarchyFromLive(liveOffices, liveCategories = []) {
  const catByDept = {}
  for (const c of liveCategories) {
    const dept = c.department_id
    if (!dept) continue
    if (!catByDept[dept]) catByDept[dept] = []
    catByDept[dept].push(c.name)
  }

  const grouped = new Map()
  for (const o of liveOffices) {
    const dept = o.department_id || 'OTHER'
    if (!grouped.has(dept)) grouped.set(dept, [])
    grouped.get(dept).push(o)
  }

  const rows = []
  for (const [dept, items] of grouped.entries()) {
    const cats = catByDept[dept]?.length ? catByDept[dept] : DEFAULT_DEPT_CATEGORIES[dept] || ['General']
    const activeCount = items.filter((i) => i.active).length
    const totalOpen = items.reduce((sum, i) => sum + Number(i.open_tickets || 0), 0)
    const deptAdmins = Number(items[0]?.admins || 0)

    rows.push({
      id: `dept-${dept}`,
      departmentId: dept,
      name: DEPT_LABELS[dept] || `${dept} (authority)`,
      isParent: true,
      isLive: true,
      categories: cats,
      admin: `${deptAdmins} office admin${deptAdmins === 1 ? '' : 's'}`,
      engineers: totalOpen,
      active: `${activeCount}/${items.length} On`,
    })

    for (const o of items) {
      const adminsNum = Number(o.admins || 0)
      rows.push({
        id: o.id,
        departmentId: dept,
        name: o.name,
        parent: dept,
        isParent: false,
        isLive: true,
        categories: cats,
        admin: adminsNum > 0 ? `${adminsNum} dept admin${adminsNum === 1 ? '' : 's'}` : 'Not assigned',
        engineers: Number(o.open_tickets || 0),
        active: o.active ? 'On' : 'Off',
        activeBool: Boolean(o.active),
      })
    }
  }
  return rows
}

export default function AdminOffices() {
  const [offices, setOffices] = useState(SUPERADMIN_OFFICES)
  const [isLive, setIsLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [togglingId, setTogglingId] = useState(null)
  const [step, setStep] = useState(1) // 1: Details, 2: Categories, 3: Admin
  const [searchFilter, setSearchFilter] = useState('')
  const [toastMsg, setToastMsg] = useState(null)

  const loadOffices = useCallback(async () => {
    setLoading(true)
    try {
      const [officeRows, categoryRows] = await Promise.all([
        fetchAdminOffices(),
        fetchAdminCategories().catch(() => []),
      ])
      if (Array.isArray(officeRows) && officeRows.length > 0) {
        setOffices(buildHierarchyFromLive(officeRows, Array.isArray(categoryRows) ? categoryRows : []))
        setIsLive(true)
      }
    } catch {
      // Keep fallback data if backend is unreachable
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOffices()
  }, [loadOffices])

  const handleToggleOfficeActive = async (office) => {
    if (office.isParent) return
    const nextActive = office.active !== 'On'

    if (office.isLive) {
      setTogglingId(office.id)
      try {
        const updated = await updateAdminOffice(office.id, { active: nextActive })
        setOffices((prev) => {
          const updatedList = prev.map((row) =>
            row.id === office.id
              ? {
                  ...row,
                  active: updated.active ? 'On' : 'Off',
                  activeBool: Boolean(updated.active),
                }
              : row
          )
          // Recompute parent active counts
          return updatedList.map((row) => {
            if (!row.isParent || !row.departmentId) return row
            const children = updatedList.filter((c) => !c.isParent && c.departmentId === row.departmentId)
            const activeCount = children.filter((c) => c.active === 'On').length
            return { ...row, active: `${activeCount}/${children.length} On` }
          })
        })
        showToast(`${office.name} is now ${updated.active ? 'active (On)' : 'inactive (Off)'}.`)
      } catch (err) {
        showToast(err?.message || 'Failed to update office status.')
      } finally {
        setTogglingId(null)
      }
      return
    }

    setOffices((prev) =>
      prev.map((row) =>
        row.id === office.id ? { ...row, active: nextActive ? 'On' : 'Off' } : row
      )
    )
    showToast(`${office.name} set to ${nextActive ? 'On' : 'Off'}.`)
  }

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
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Offices
            </h1>
            {isLive && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Authorities and their regional offices. Click an office&apos;s On/Off pill to activate or deactivate it.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadOffices}
            disabled={loading}
            className="px-3.5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={scrollToWizard}
            className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer"
          >
            Onboard new office
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Offices Hierarchy Table */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-3">
            <input
              type="search"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter offices by name, authority, or category..."
              className="w-full sm:max-w-sm border border-slate-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25"
            />
            <span className="text-xs text-slate-500 whitespace-nowrap">
              {offices.filter((o) => !o.isParent).length} offices
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                  <th className="py-3 px-4 font-semibold">Office</th>
                  <th className="py-3 px-4 font-semibold">Categories handled</th>
                  <th className="py-3 px-4 font-semibold">Admin</th>
                  <th className="py-3 px-4 font-semibold">{isLive ? 'Open tickets' : 'Engineers'}</th>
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

                      {/* Active Status Toggle Pill */}
                      <td className="py-3 px-4 text-right">
                        {isParent ? (
                          <span className="text-xs font-semibold text-slate-600">
                            {office.active}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={togglingId === office.id}
                            onClick={() => handleToggleOfficeActive(office)}
                            title={office.active === 'On' ? 'Click to deactivate office' : 'Click to activate office'}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                              office.active === 'On'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200/80'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200/80'
                            }`}
                          >
                            {togglingId === office.id ? '...' : office.active}
                          </button>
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
