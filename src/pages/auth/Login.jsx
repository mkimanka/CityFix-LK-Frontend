import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { getRole } from '../../data/departments.js'
import { loginUser } from '../../api/auth.js'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const registered = location.state?.registered === true
  const passwordReset = location.state?.passwordReset === true
  const [identifier, setIdentifier] = useState(location.state?.identifier || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanId = identifier.trim()
    if (!cleanId || !password) {
      return setError('Email or phone and password are required.')
    }

    setSubmitting(true)
    try {
      const data = await loginUser({ identifier: cleanId, password })
      login(data.user, data.token)
      const home = getRole(data.user?.role)?.home || '/'
      nav(home, { replace: true })
    } catch (err) {
      setError(err.message || 'Invalid email/phone or password.')
    } finally {
      setSubmitting(false)
    }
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
            Sign in with your email or phone number. You&apos;ll be directed to your portal automatically.
          </p>
        </div>

        {registered && !error && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-800"
          >
            Account created successfully. Please sign in to continue.
          </div>
        )}

        {passwordReset && !error && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-800"
          >
            Password reset successfully. Please sign in with your new password.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <Field
          label="Email or phone"
          id="id"
          type="text"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="name@example.lk or 07X XXX XXXX"
        />

        <Field
          label="Password"
          id="pw"
          type={showPassword ? 'text' : 'password'}
          required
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

        <div className="flex justify-end -mt-2">
          <Link
            to="/forgot-password"
            state={{ identifier: identifier.trim() }}
            className="text-xs font-semibold text-[#0f766e] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" disabled={submitting} className="h-[50px] text-sm sm:text-[15px]">
          {submitting ? 'Signing in...' : 'Sign in'}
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
