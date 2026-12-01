// Small shared UI pieces that match the design: 12px radius, 44px+ targets, teal primary.
export function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center ${dark ? 'bg-brand' : 'bg-brand'}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" />
        </svg>
      </div>
      <span className="text-lg font-bold">CityFix LK</span>
    </div>
  )
}

export function Button({ variant = 'primary', className = '', ...p }) {
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    outline: 'bg-white text-brand border border-brand hover:bg-brand-soft',
    ghost: 'bg-white text-ink border border-line hover:bg-surface',
  }[variant]
  return <button className={`min-h-[52px] px-6 rounded-xl font-semibold text-[15px] transition-colors ${v} ${className}`} {...p} />
}

export function Field({ label, id, className = '', children, ...p }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-slate-700">{label}</label>
      {children ?? <input id={id} className={`h-[52px] border border-line rounded-xl px-4 bg-white text-[15px] ${className}`} {...p} />}
    </div>
  )
}

export function Select({ label, id, options, ...p }) {
  return (
    <Field label={label} id={id}>
      <select id={id} className="h-[52px] border border-line rounded-xl px-3.5 bg-white text-[15px] font-medium" {...p}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  )
}

const STATUS = {
  Pending: 'bg-slate-200 text-slate-700',
  Assigned: 'bg-blue-100 text-blue-800',
  'In Progress': 'bg-amber-100 text-amber-800',
  Resolved: 'bg-green-100 text-green-800',
}
export function StatusPill({ status }) {
  return <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS[status] ?? STATUS.Pending}`}>{status}</span>
}

export function PageStub({ title, note }) {
  return (
    <div className="max-w-3xl">
      <h1 className="text-[28px] font-bold tracking-tight mb-1">{title}</h1>
      <p className="text-muted mb-6">{note ?? 'TODO: build this page from the design.'}</p>
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-slate-500 text-sm">Page content goes here.</div>
    </div>
  )
}
