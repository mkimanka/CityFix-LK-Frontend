import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field } from '../../components/ui.jsx'
import { requestPasswordReset, resetPassword } from '../../api/auth.js'

export default function ForgotPassword() {
  const nav = useNavigate()
  const location = useLocation()

  const [step, setStep] = useState(1) // 1: request code, 2: verify code + set password
  const [identifier, setIdentifier] = useState(location.state?.identifier || '')
  const [maskedTarget, setMaskedTarget] = useState('')
  const [devCode, setDevCode] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleRequestCode = async (e) => {
    e.preventDefault()
    setError('')
    setInfoMsg('')

    const cleanId = identifier.trim()
    if (!cleanId) {
      return setError('Please enter your registered email address or phone number.')
    }

    setSubmitting(true)
    try {
      const res = await requestPasswordReset(cleanId)
      setMaskedTarget(res.maskedTarget || cleanId)
      setDevCode(res.devCode || '')
      setStep(2)
      setInfoMsg(
        `A 6-digit reset code was generated for ${res.maskedTarget || cleanId} (valid for ${res.expiresInMinutes || 10} minutes).`
      )
    } catch (err) {
      setError(err.message || 'Could not find an active account with that email or phone.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    setError('')
    setInfoMsg('')
    setSubmitting(true)
    try {
      const res = await requestPasswordReset(identifier.trim())
      setMaskedTarget(res.maskedTarget || identifier.trim())
      setDevCode(res.devCode || '')
      setCode('')
      setInfoMsg(`A new reset code has been sent to ${res.maskedTarget || identifier.trim()}.`)
    } catch (err) {
      setError(err.message || 'Failed to resend reset code.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setError('')

    const cleanCode = code.trim()
    if (!cleanCode) {
      return setError('Please enter the 6-digit verification code.')
    }
    if (newPassword.length < 8) {
      return setError('New password must be at least 8 characters long.')
    }
    if (newPassword !== confirmPassword) {
      return setError('Passwords do not match.')
    }

    setSubmitting(true)
    try {
      await resetPassword({
        identifier: identifier.trim(),
        code: cleanCode,
        newPassword,
      })
      nav('/login', {
        replace: true,
        state: {
          passwordReset: true,
          identifier: identifier.trim(),
        },
      })
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please check your code and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      headline="Recover your account."
      text="Forgot your password? Verify your registered email or phone number with a one-time code and choose a new password in seconds."
      footer="Western Province Civic Response Network · Colombo · Gampaha · Kalutara"
    >
      <div className="flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                step === 1
                  ? 'bg-[#ccfbf1] text-[#0f766e]'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              1. Account
            </span>
            <span className="h-px w-5 bg-slate-200" />
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                step === 2
                  ? 'bg-[#ccfbf1] text-[#0f766e]'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              2. New password
            </span>
          </div>

          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            {step === 1 ? 'Forgot password?' : 'Reset your password'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {step === 1
              ? 'Enter your email address or phone number and we will send a 6-digit verification code.'
              : `Enter the verification code sent to ${maskedTarget} and choose a new password.`}
          </p>
        </div>

        {infoMsg && !error && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-800"
          >
            {infoMsg}
          </div>
        )}

        {step === 2 && devCode && (
          <div className="rounded-xl border border-dashed border-[#0f766e]/40 bg-[#f0fdfa] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              <span className="font-semibold text-[#0f766e]">Verification code:</span>{' '}
              <span className="font-mono font-bold tracking-widest text-sm text-slate-900">
                {devCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCode(devCode)}
              className="px-2.5 py-1 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-[11px] font-semibold transition cursor-pointer shrink-0"
            >
              Fill code
            </button>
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

        {step === 1 ? (
          <form onSubmit={handleRequestCode} className="flex flex-col gap-5">
            <Field
              label="Email or phone"
              id="reset-identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@example.lk or 07X XXX XXXX"
            />

            <Button type="submit" disabled={submitting} className="h-[50px] text-sm sm:text-[15px]">
              {submitting ? 'Sending code...' : 'Send reset code'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
            <Field
              label="6-digit verification code"
              id="reset-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
            />

            <Field
              label="New password"
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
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

            <Field
              label="Confirm new password"
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
            />

            <Button type="submit" disabled={submitting} className="h-[50px] text-sm sm:text-[15px] mt-1">
              {submitting ? 'Updating password...' : 'Reset password'}
            </Button>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1)
                  setError('')
                  setInfoMsg('')
                  setCode('')
                  setDevCode('')
                }}
                className="font-medium hover:text-slate-800 transition cursor-pointer"
              >
                &larr; Change email/phone
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleResendCode}
                className="font-semibold text-[#0f766e] hover:underline disabled:opacity-50 cursor-pointer"
              >
                Resend code
              </button>
            </div>
          </form>
        )}

        <p className="text-center text-xs sm:text-sm text-slate-500 pt-1 border-t border-slate-100">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#0f766e] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
