import { useEffect, useState, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SUPERADMIN_USERS } from '../../data/superadminData.js'

export default function AdminUsers() {
  const [searchParams] = useSearchParams()
  const [users, setUsers] = useState(SUPERADMIN_USERS)
  const [activeRoleTab, setActiveRoleTab] = useState('All')
  const [searchFilter, setSearchFilter] = useState(() => searchParams.get('q') || '')

  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearchFilter(q)
  }, [searchParams])

  // Create user form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Office admin')
  const [office, setOffice] = useState('RDA Western Province')

  // Password reset modal state
  const [resetModalUser, setResetModalUser] = useState(null)
  const [tempPassword, setTempPassword] = useState('')
  const [toastMsg, setToastMsg] = useState(null)
  const formRef = useRef(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3500)
  }

  // Filtered users by role tab and search query
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Role filter
      if (activeRoleTab !== 'All' && u.role.toLowerCase() !== activeRoleTab.toLowerCase()) {
        return false
      }
      // Search filter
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

  // Handle Create User
  const handleCreateUser = (e) => {
    e.preventDefault()
    if (!fullName.trim() || !email.trim()) return

    const newUser = {
      id: `usr-${Date.now()}`,
      name: fullName.trim(),
      email: email.trim(),
      role: role,
      office: role === 'Citizen' || role === 'Super admin' ? 'Not applicable' : office,
      status: 'Active',
    }

    setUsers((prev) => [newUser, ...prev])
    setFullName('')
    setEmail('')
    showToast(`Created account for ${newUser.name} (${newUser.role}) successfully.`)
  }

  // Handle Toggle Deactivate / Reactivate
  const handleToggleStatus = (userId) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'Active' ? 'Deactivated' : 'Active'
          showToast(`User ${u.name} is now ${newStatus.toLowerCase()}.`)
          return { ...u, status: newStatus }
        }
        return u
      })
    )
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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Users and roles
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create accounts, assign an office and manage access.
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

      {/* Role Filter Tabs matching mockup */}
      <div>
        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs">
          {['All', 'Citizen', 'Field engineer', 'Office admin', 'Super admin'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveRoleTab(tab)}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${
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
                {filteredUsers.map((u) => (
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

                    {/* Role Pill matching mockup */}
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
                    <td className="py-3 px-4 text-right">
                      {u.role === 'Citizen' ? (
                        u.status === 'Active' ? (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u.id)}
                            className="text-xs font-semibold text-slate-600 hover:text-red-600 hover:underline cursor-pointer"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u.id)}
                            className="text-xs font-semibold text-[#0f766e] hover:underline cursor-pointer"
                          >
                            Reactivate
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTriggerReset(u)}
                          className="text-xs font-semibold text-[#0f766e] hover:underline cursor-pointer"
                        >
                          Reset password
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: "Create user" Form Card matching mockup */}
        <div
          ref={formRef}
          className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs"
        >
          <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4">
            Create user
          </h2>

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
                placeholder="Full name"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs"
              />
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@office.example.lk"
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
                <option value="Citizen">Citizen</option>
                <option value="Super admin">Super admin</option>
              </select>
            </div>

            {/* Office (required for office admin and field engineer) */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Office (required for office admin and field engineer)
              </label>
              <select
                disabled={role === 'Citizen' || role === 'Super admin'}
                value={role === 'Citizen' || role === 'Super admin' ? 'Not applicable' : office}
                onChange={(e) => setOffice(e.target.value)}
                className={`w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 shadow-2xs ${
                  role === 'Citizen' || role === 'Super admin'
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : 'cursor-pointer'
                }`}
              >
                <option value="RDA Western Province">RDA Western Province</option>
                <option value="RDA Gampaha District">RDA Gampaha District</option>
                <option value="NWSDB Colombo Region">NWSDB Colombo Region</option>
                <option value="CEB Colombo South">CEB Colombo South</option>
                <option value="Colombo Municipal Council">Colombo Municipal Council</option>
                <option value="Negombo Municipal Council">Negombo Municipal Council</option>
                <option value="Not applicable">Not applicable</option>
              </select>
            </div>

            {/* Action Buttons: Cancel and Create user */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFullName('')
                  setEmail('')
                }}
                className="flex-1 py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition text-center shadow-2xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 px-6 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs text-center cursor-pointer"
              >
                Create user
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
