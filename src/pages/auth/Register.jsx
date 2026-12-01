import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function Register() {
  const { login } = useAuth()
  const nav = useNavigate()
  const submit = (e) => {
    e.preventDefault()
    login({ role: 'citizen', dept: null, name: 'Citizen' })
    nav('/citizen/home')
  }
  return (
    <AuthShell
      headline="Make your street better."
      text="Create a free citizen account to report issues, upvote problems your neighbours have already raised, and get a notification the moment a crew is dispatched."
      footer="Your reports go to RDA, NWSDB, CEB or your Municipal Council, whichever is responsible.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <h2 className="text-[32px] font-bold tracking-tight mb-1.5">Create your account</h2>
          <p className="text-[15px] text-muted">It takes less than a minute.</p>
        </div>
        <Field label="Full name" id="name" placeholder="Your full name" />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Email" id="email" type="email" placeholder="name@example.lk" />
          <Field label="Phone" id="phone" type="tel" placeholder="07X XXX XXXX" />
        </div>
        <Field label="Ward (optional)" id="ward" placeholder="Select your ward" />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Password" id="pw" type="password" placeholder="At least 8 characters" />
          <Field label="Confirm password" id="pw2" type="password" placeholder="Re-enter your password" />
        </div>
        <label className="flex items-center gap-2.5 min-h-11 text-[13px] text-slate-700">
          <input type="checkbox" className="w-5 h-5 accent-brand" /> I agree to the Terms of use and Privacy policy
        </label>
        <Button type="submit" className="h-[54px] text-base">Create account</Button>
        <p className="text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-semibold text-brand">Log in</Link></p>
      </form>
    </AuthShell>
  )
}
