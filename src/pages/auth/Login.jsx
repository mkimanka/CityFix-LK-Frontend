import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field, Select } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENTS, ROLES, getRole } from '../../data/departments.js'

const DEMO_EMAILS = {
  citizen: 'nimali@example.lk',
  engineer: 'sunil.p@rda.example.lk',
  office: 'mfernando@rda.example.lk',
  admin: 'admin@cityfix.example.lk',
}

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [role, setRole] = useState('citizen')
  const [dept, setDept] = useState('RDA')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const needsDept = role === 'engineer' || role === 'office'

  const handleSelectRole = (nextRole) => {
    setRole(nextRole)
    if (!identifier || Object.values(DEMO_EMAILS).includes(identifier)) {
      setIdentifier(DEMO_EMAILS[nextRole] || '')
    }
  }

  const submit = (e) => {
    e.preventDefault()
    // Prototype auth: accepts demo/entered credentials and routes to the selected role portal.
    login({ role, dept: needsDept ? dept : null, name: role })
    nav(getRole(role).home)
  }

  return (
    <AuthShell
      headline="Report. Track. Fix."
      text="Tell your council about potholes, water leaks, garbage and broken streetlights. We route every report to the right office and keep you updated until it is fixed."
      footer="Western Province Civic Response Network · Colombo · Gampaha · Kalutara"
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
            Welcome back
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Select your portal role and sign in to continue.
          </p>
        </div>

        <Select
          label="Log in as"
          id="role"
          value={role}
          onChange={(e) => handleSelectRole(e.target.value)}
          options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
        />

        {needsDept && (
          <Select
            label="Authority / Department"
            id="dept"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.name }))}
          />
        )}

        <Field
          label="Email or phone"
          id="id"
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="name@example.lk or 07X XXX XXXX"
        />

        <Field
          label="Password"
          id="pw"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
            >
              {showPassword ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          }
        />

        <Button type="submit" className="h-[50px] text-sm sm:text-[15px] mt-1">
          Sign in to {getRole(role).label} portal
        </Button>

        <p className="text-center text-xs sm:text-sm text-slate-500 pt-1">
          New to CityFix LK?{' '}
          <Link to="/register" className="font-semibold text-[#0f766e] hover:underline">
            Create citizen account
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
