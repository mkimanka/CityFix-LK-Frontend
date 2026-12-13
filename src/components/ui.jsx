// Shared UI primitives: crisp elevation, focus rings, accessible touch targets, teal primary.
export function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#14b8a6] to-[#0f766e] flex items-center justify-center shadow-xs ${
          dark ? 'ring-1 ring-white/15' : 'shadow-teal-900/15'
        }`}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      </div>
      <span
        className={`text-lg font-bold tracking-tight ${
          dark ? 'text-white' : 'text-slate-900'
        }`}
      >
        CityFix <span className={dark ? 'text-teal-400' : 'text-[#0f766e]'}>LK</span>
      </span>
    </div>
  )
}

export function Button({ variant = 'primary', className = '', ...p }) {
  const v = {
    primary:
      'bg-[#0f766e] text-white hover:bg-[#115e59] shadow-sm shadow-teal-900/15 focus-visible:ring-4 focus-visible:ring-[#0f766e]/25',
    outline:
      'bg-white text-[#0f766e] border border-[#0f766e]/35 hover:bg-[#f0fdfa] hover:border-[#0f766e] shadow-2xs focus-visible:ring-4 focus-visible:ring-[#0f766e]/15',
    ghost:
      'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-slate-900 shadow-2xs focus-visible:ring-4 focus-visible:ring-slate-200',
  }[variant]
  return (
    <button
      className={`min-h-[48px] px-5 rounded-xl font-semibold text-sm transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none ${v} ${className}`}
      {...p}
    />
  )
}

export function Field({ label, id, className = '', rightSlot, children, ...p }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-slate-700 tracking-wide">
        {label}
      </label>
      <div className="relative">
        {children ?? (
          <input
            id={id}
            className={`w-full h-[48px] border border-slate-200/90 rounded-xl px-3.5 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs transition-all focus:border-[#0f766e] focus:ring-4 focus:ring-[#0f766e]/12 ${
              rightSlot ? 'pr-11' : ''
            } ${className}`}
            {...p}
          />
        )}
        {rightSlot && (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{rightSlot}</div>
        )}
      </div>
    </div>
  )
}

export function Select({ label, id, options, className = '', ...p }) {
  return (
    <Field label={label} id={id}>
      <div className="relative">
        <select
          id={id}
          className={`w-full h-[48px] appearance-none border border-slate-200/90 rounded-xl pl-3.5 pr-10 bg-white text-sm font-medium text-slate-900 shadow-2xs transition-all focus:border-[#0f766e] focus:ring-4 focus:ring-[#0f766e]/12 cursor-pointer ${className}`}
          {...p}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>
    </Field>
  )
}

const STATUS = {
  Pending: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/80',
  Assigned: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/80',
  'In Progress': 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
}
export function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
        STATUS[status] ?? STATUS.Pending
      }`}
    >
      {status}
    </span>
  )
}

export function PageStub({ title, note }) {
  return (
    <div className="max-w-3xl">
      <h1 className="text-[28px] font-bold tracking-tight mb-1">{title}</h1>
      <p className="text-muted mb-6">{note ?? 'TODO: build this page from the design.'}</p>
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-slate-500 text-sm">
        Page content goes here.
      </div>
    </div>
  )
}
