import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field, Select } from '../../components/ui.jsx'
import { registerCitizen } from '../../api/auth.js'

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
  const nav = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [ward, setWard] = useState('Kotte')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreed, setAgreed] = useState(true)
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    const name = fullName.trim()
    const cleanEmail = email.trim()
    const cleanPhone = phone.trim()

    if (!name) return setError('Full name is required.')
    if (!cleanEmail && !cleanPhone) return setError('Please enter an email address or phone number.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    if (!agreed) return setError('Please agree to the Terms of use and Privacy policy.')

    setSubmitting(true)
    try {
      await registerCitizen({
        name,
        email: cleanEmail,
        phone: cleanPhone,
        password,
        ward,
        language: 'en',
      })
      nav('/login', {
        replace: true,
        state: {
          registered: true,
          identifier: cleanEmail || cleanPhone,
        },
      })
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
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

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <Field
          label="Full name"
          id="name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field
            label="Email"
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.lk"
          />
          <Field
            label="Phone"
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="07X XXX XXXX"
          />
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
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-600 py-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0f766e] accent-[#0f766e]"
          />
          <span>
            I agree to the{' '}
            <span className="font-semibold text-slate-800">Terms of use</span> and{' '}
            <span className="font-semibold text-slate-800">Privacy policy</span>.
          </span>
        </label>

        <Button type="submit" disabled={submitting} className="h-[50px] text-sm sm:text-[15px]">
          {submitting ? 'Creating account...' : 'Create citizen account'}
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
