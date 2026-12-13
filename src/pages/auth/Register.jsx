import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field, Select } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const WESTERN_WARDS = [
  { value: 'Colombo 07', label: 'Colombo 07 — Cinnamon Gardens' },
  { value: 'Kotte', label: 'Sri Jayawardenepura Kotte' },
  { value: 'Dehiwala', label: 'Dehiwala - Mount Lavinia' },
  { value: 'Maharagama', label: 'Maharagama' },
  { value: 'Moratuwa', label: 'Moratuwa' },
  { value: 'Gampaha', label: 'Gampaha' },
  { value: 'Negombo', label: 'Negombo' },
  { value: 'Kalutara', label: 'Kalutara' },
]

export default function Register() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [fullName, setFullName] = useState('')
  const [ward, setWard] = useState('Kotte')
  const [showPw, setShowPw] = useState(false)

  const submit = (e) => {
    e.preventDefault()
    login({ role: 'citizen', dept: null, name: fullName.trim() || 'Citizen' })
    nav('/citizen/home')
  }

  return (
    <AuthShell
      headline="Make your street better."
      text="Create a free citizen account to report issues, upvote problems your neighbours have already raised, and get a notification the moment a crew is dispatched."
      footer="Your reports route directly to RDA Western Province, NWSDB, CEB or your Municipal Council."
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
            Create your account
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Join Western Province citizens keeping neighbourhoods safe.
          </p>
        </div>

        <Field
          label="Full name"
          id="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Email" id="email" type="email" placeholder="name@example.lk" />
          <Field label="Phone" id="phone" type="tel" placeholder="07X XXX XXXX" />
        </div>

        <Select
          label="Ward / Local area (Western Province)"
          id="ward"
          value={ward}
          onChange={(e) => setWard(e.target.value)}
          options={WESTERN_WARDS}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field
            label="Password"
            id="pw"
            type={showPw ? 'text' : 'password'}
            placeholder="8+ characters"
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            }
          />
          <Field
            label="Confirm password"
            id="pw2"
            type={showPw ? 'text' : 'password'}
            placeholder="Re-enter password"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-600 py-1 cursor-pointer select-none">
          <input
            type="checkbox"
            defaultChecked
            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0f766e] accent-[#0f766e]"
          />
          <span>
            I agree to the{' '}
            <span className="font-semibold text-slate-800">Terms of use</span> and{' '}
            <span className="font-semibold text-slate-800">Privacy policy</span>.
          </span>
        </label>

        <Button type="submit" className="h-[50px] text-sm sm:text-[15px]">
          Create citizen account
        </Button>

        <p className="text-center text-xs sm:text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#0f766e] hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
