import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../layouts/AuthShell.jsx'
import { Button, Field, Select } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEPARTMENTS, ROLES, getRole } from '../../data/departments.js'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [role, setRole] = useState('citizen')
  const [dept, setDept] = useState('RDA')
  const needsDept = role === 'engineer' || role === 'office'

  const submit = (e) => {
    e.preventDefault()
    // Prototype: any email/password works. Real auth replaces this later.
    login({ role, dept: needsDept ? dept : null, name: role })
    nav(getRole(role).home)
  }

  return (
    <AuthShell
      headline="Report. Track. Fix."
      text="Tell your council about potholes, water leaks, garbage and broken streetlights. We route every report to the right office and keep you updated until it is fixed."
      footer="Colombo · Kandy · Galle · Pita Kotte">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div>
          <h2 className="text-[32px] font-bold tracking-tight mb-1.5">Welcome back</h2>
          <p className="text-[15px] text-muted">Choose who you are logging in as, then enter your details.</p>
        </div>
        <Field label="Email or phone" id="id" type="text" placeholder="name@example.lk or 07X XXX XXXX" />
        <Field label="Password" id="pw" type="password" placeholder="Enter your password" />
        <Select label="Log in as" id="role" value={role} onChange={(e) => setRole(e.target.value)}
          options={ROLES.map((r) => ({ value: r.id, label: r.label }))} />
        {needsDept && (
          <Select label="Department" id="dept" value={dept} onChange={(e) => setDept(e.target.value)}
            options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.name }))} />
        )}
        <Button type="submit" className="h-[54px] text-base">Log in</Button>
        <p className="text-center text-sm text-muted">New to CityFix LK? <Link to="/register" className="font-semibold text-brand">Create account</Link></p>
      </form>
    </AuthShell>
  )
}
