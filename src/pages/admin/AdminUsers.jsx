import { useEffect, useState, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SUPERADMIN_USERS } from '../../data/superadminData.js'
import { DEPARTMENTS, getDept } from '../../data/departments.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { createAdminUser, fetchAdminUsers, updateAdminUser } from '../../api/admin.js'
import { fetchCrews } from '../../api/crews.js'

const ROLE_TO_LABEL = {
  citizen: 'Citizen',
  engineer: 'Field engineer',
  office: 'Office admin',
  admin: 'Super admin',
}

const LABEL_TO_ROLE = {
  Citizen: 'citizen',
  'Field engineer': 'engineer',
  'Office admin': 'office',
  'Super admin': 'admin',
}

function mapApiUser(row) {
  const roleLabel = ROLE_TO_LABEL[row.role] || row.role
  const officeLabel = row.department_id
    ? getDept(row.department_id)?.office || row.department_id
    : 'Not applicable'
  return {
    id: row.id,
    name: row.name,
    email: row.email || row.phone || '—',
    phone: row.phone || '',
    role: roleLabel,
    roleCode: row.role,
    departmentId: row.department_id || null,
    crewId: row.crew_id || null,
    office: officeLabel,
    status: row.active === false ? 'Deactivated' : 'Active',
  }
}

export default function AdminUsers() {
  const { user: currentUser } = useAuth()
  const [searchParams] = useSearchParams()
  const [users, setUsers] = useState([])
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [activeRoleTab, setActiveRoleTab] = useState('All')
  const [searchFilter, setSearchFilter] = useState(() => searchParams.get('q') || '')

  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearchFilter(q)
  }, [searchParams])

  useEffect(() => {
    let cancelled = false
    setLoadingUsers(true)
    fetchAdminUsers()
      .then((rows) => {
        if (cancelled) return
        setUsers((Array.isArray(rows) ? rows : []).map(mapApiUser))
        setIsLive(true)
      })
      .catch(() => {
        if (cancelled) return
        setUsers(SUPERADMIN_USERS)
        setIsLive(false)
      })
      .finally(() => {
        if (!cancelled) setLoadingUsers(false)
      })
    return () => { cancelled = true }
  }, [])

  // Create user form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('Office admin')
  const [department, setDepartment] = useState('RDA')
  const [crewId, setCrewId] = useState('')
  const [deptCrews, setDeptCrews] = useState([])
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  // Password reset modal state
  const [resetModalUser, setResetModalUser] = useState(null)
  const [tempPassword, setTempPassword] = useState('')
  const [toastMsg, setToastMsg] = useState(null)
  const formRef = useRef(null)

  useEffect(() => {
    if (role !== 'Field engineer') {
      setDeptCrews([])
      setCrewId('')
      return
    }
    let cancelled = false
    fetchCrews(department)
      .then((rows) => {
        if (cancelled) return
        const list = Array.isArray(rows) ? rows : []
        setDeptCrews(list)
        setCrewId(list[0] ? String(list[0].id) : '')
      })
      .catch(() => {
        if (!cancelled) {
          setDeptCrews([])
          setCrewId('')
        }
      })
    return () => { cancelled = true }
  }, [role, department])

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  // Filtered users by role tab and search query
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (activeRoleTab !== 'All' && u.role.toLowerCase() !== activeRoleTab.toLowerCase()) {
        return false
      }
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase()
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.office.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [users, activeRoleTab, searchFilter])

  // Handle Create User (POST /api/admin/users)
  const handleCreateUser = async (e) => {
    e.preventDefault()
    setCreateError('')

    const name = fullName.trim()
    const cleanEmail = email.trim()
    const cleanPhone = phone.trim()
    const roleCode = LABEL_TO_ROLE[role] || 'office'

    if (!name || (!cleanEmail && !cleanPhone)) {
      setCreateError('Full name and email or phone are required.')
      return
    }
    if (password.length < 8) {
      setCreateError('Password must be at least 8 characters.')
      return
    }

    setCreating(true)
    try {
      const created = await createAdminUser({
        name,
        email: cleanEmail,
        phone: cleanPhone,
        password,
        role: roleCode,
        department: roleCode === 'admin' ? undefined : department,
        crewId: roleCode === 'engineer' && crewId ? Number(crewId) : undefined,
      })
      const mapped = mapApiUser({ ...created, phone: cleanPhone || null, active: true })
      setUsers((prev) => [mapped, ...prev])
      setIsLive(true)
      setFullName('')
      setEmail('')
      setPhone('')
      setPassword('')
      showToast(`Created account for ${mapped.name} (${mapped.role}) successfully.`)
    } catch (err) {
      setCreateError(err.message || 'Could not create user.')
    } finally {
      setCreating(false)
    }
  }

  // Handle Toggle Deactivate / Reactivate (PATCH /api/admin/users/:id)
  const handleToggleStatus = async (targetUser) => {
    if (togglingId) return
    const nextActive = targetUser.status !== 'Active'
    if (isLive) {
      setTogglingId(targetUser.id)
      try {
        await updateAdminUser(targetUser.id, { active: nextActive })
      } catch (err) {
        showToast(err.message || 'Could not update user status.')
        setTogglingId(null)
        return
      } finally {
        setTogglingId(null)
      }
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id
          ? { ...u, status: nextActive ? 'Active' : 'Deactivated' }
          : u
      )
    )
    showToast(`User ${targetUser.name} is now ${nextActive ? 'active' : 'deactivated'}.`)
  }

  // Handle Trigger Reset Password
  const handleTriggerReset = (user) => {
    const generated = `CityFix#${Math.floor(1000 + Math.random() * 9000)}`
    setTempPassword(generated)
    setResetModalUser(user)
  }

  const handleConfirmReset = () => {
    const name = resetModalUser?.name
    setResetModalUser(null)
    showToast(`Temporary password issued for ${name}.`)
  }

  const scrollToCreateForm = () => {
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth' })
      const firstInput = formRef.current.querySelector('input')
      if (firstInput) firstInput.focus()
    }
  }

  const needsDept = role === 'Office admin' || role === 'Field engineer'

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

      {/* Page Header: Title, Subtitle, and Create user button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Users and roles
            </h1>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live ({users.length})
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Create staff accounts, assign departments &amp; crews, and manage access.
          </p>
        </div>

        <button
          type="button"
          onClick={scrollToCreateForm}
          className="px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          Create user
        </button>
      </div>

      {/* Role Filter Tabs */}
      <div className="max-w-full overflow-x-auto scrollbar-none">
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
          {['All', 'Citizen', 'Field engineer', 'Office admin', 'Super admin'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveRoleTab(tab)}
              className={`whitespace-nowrap px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
                activeRoleTab === tab
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Users Table */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600 font-semibold">
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Office</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingUsers ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Loading users...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      No users match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelf = currentUser?.id && u.id === currentUser.id
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        {/* Name & Email */}
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 leading-snug">
                            {u.name}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {u.email}
                          </div>
                        </td>

                        {/* Role Pill */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              u.role === 'Office admin'
                                ? 'bg-blue-100 text-blue-700'
                                : u.role === 'Field engineer'
                                ? 'bg-teal-100 text-teal-800'
                                : u.role === 'Super admin'
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>

                        {/* Office */}
                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {u.office}
                        </td>

                        {/* Status Pill */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              u.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={togglingId === u.id}
                                onClick={() => handleToggleStatus(u)}
                                className={`text-xs font-semibold hover:underline disabled:opacity-50 cursor-pointer ${
                                  u.status === 'Active'
                                    ? 'text-slate-600 hover:text-red-600'
                                    : 'text-[#0f766e]'
                                }`}
                              >
                                {u.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                              </button>
                            )}
                            {u.role !== 'Citizen' && !isLive && (
                              <button
                                type="button"
                                onClick={() => handleTriggerReset(u)}
                                className="text-xs font-semibold text-[#0f766e] hover:underline cursor-pointer"
                              >
                                Reset password
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: "Create user" Form Card (POST /api/admin/users) */}
        <div
          ref={formRef}
          className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
        >
          <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
            Create staff user
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Create Office admin, Field engineer, or Super admin accounts.
          </p>

          {createError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {createError}
            </div>
          )}

          <form onSubmit={handleCreateUser} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Full name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Chathura Perera"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
              />
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required={!phone.trim()}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@rda.cityfix.lk"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Phone (optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Password (8+ characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
              />
            </div>

            {/* Role */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer"
              >
                <option value="Office admin">Office admin</option>
                <option value="Field engineer">Field engineer</option>
                <option value="Super admin">Super admin</option>
              </select>
            </div>

            {/* Department */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Department (required for staff)
              </label>
              <select
                disabled={!needsDept}
                value={needsDept ? department : ''}
                onChange={(e) => setDepartment(e.target.value)}
                className={`w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs ${
                  !needsDept ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                {!needsDept ? (
                  <option value="">Not applicable</option>
                ) : (
                  DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id} — {d.office}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Optional Crew selector when creating a Field Engineer */}
            {role === 'Field engineer' && deptCrews.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Assign to crew (optional)
                </label>
                <select
                  value={crewId}
                  onChange={(e) => setCrewId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs cursor-pointer"
                >
                  <option value="">No crew yet</option>
                  {deptCrews.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}{c.region ? ` — ${c.region}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Action Buttons: Cancel and Create user */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFullName('')
                  setEmail('')
                  setPhone('')
                  setPassword('')
                  setCreateError('')
                }}
                className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={creating}
                className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
              >
                {creating ? 'Creating...' : 'Create user'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Password Reset Modal */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Reset Password for {resetModalUser.name}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              A temporary password has been generated for {resetModalUser.email}.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 mb-5 flex items-center justify-between">
              <span className="font-mono font-bold text-sm text-slate-800">
                {tempPassword}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(tempPassword)
                  showToast('Temporary password copied to clipboard!')
                }}
                className="text-xs font-semibold text-[#0f766e] hover:underline"
              >
                Copy
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalUser(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl transition shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
