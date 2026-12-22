import { Link } from 'react-router-dom'
import authCityBg from '../assets/auth-city-bg.svg'
import ThemeToggle from '../components/ThemeToggle.jsx'

// Split screen used by Login and Register: atmospheric civic background panel + elevated form card.
export default function AuthShell({ headline, text, footer, bgImage = authCityBg, children }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Hero Panel */}
      <div className="relative lg:w-[52%] xl:w-[54%] min-w-0 bg-[#042f2e] text-white p-5 sm:p-10 lg:p-12 xl:p-16 flex flex-col justify-between gap-5 lg:gap-10 overflow-hidden">
        {/* Background skyline anchored at bottom */}
        <img
          src={bgImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none select-none"
        />
        {/* Teal Gradient Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#042f2e]/82 via-[#0f766e]/40 to-[#042f2e]/78 pointer-events-none"
        />

        {/* Top Brand + Region Pill */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-[13px] bg-white flex items-center justify-center shadow-md shadow-black/15 group-hover:scale-[1.03] transition-transform">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#0F766E"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
            </div>
            <span className="text-xl font-bold tracking-tight text-white">CityFix LK</span>
          </Link>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold tracking-wider uppercase text-teal-100">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Western Province Grid
          </span>
        </div>

        {/* Center Hero Copy */}
        <div className="relative z-10 max-w-[540px] flex flex-col gap-2.5 sm:gap-4 my-auto py-1 sm:py-4">
          <h1 className="text-2xl sm:text-[42px] lg:text-[48px] xl:text-[54px] sm:leading-[1.08] font-extrabold tracking-tight drop-shadow-sm">
            {headline}
          </h1>
          <p className="text-xs sm:text-base xl:text-lg leading-relaxed text-white/90 drop-shadow-xs">
            {text}
          </p>
        </div>

        {/* Bottom Glassmorphic Trust Bar */}
        <div className="relative z-10 space-y-3 hidden sm:block">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 sm:p-4 max-w-[520px]">
            <div>
              <div className="text-xs sm:text-sm font-bold text-white">3 Districts</div>
              <div className="text-[11px] text-teal-100/80">Colombo · Gampaha · Kalutara</div>
            </div>
            <div className="border-l border-white/15 pl-3">
              <div className="text-xs sm:text-sm font-bold text-white">4 Authorities</div>
              <div className="text-[11px] text-teal-100/80">RDA · NWSDB · CEB · MC</div>
            </div>
            <div className="border-l border-white/15 pl-3">
              <div className="text-xs sm:text-sm font-bold text-white">AI-Routed</div>
              <div className="text-[11px] text-teal-100/80">Live SLA tracking</div>
            </div>
          </div>
          {footer && <p className="text-xs text-teal-100/80 font-medium">{footer}</p>}
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="auth-right-panel flex-1 min-w-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(20,184,166,0.08),_transparent_55%),_#f8fafc] px-5 sm:px-10 py-8 sm:py-12 flex flex-col items-center justify-center">
        <div className="w-full max-w-[450px]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0f766e] transition-colors"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              Back to public map
            </Link>
            <div className="flex items-center gap-2 sm:gap-2.5">
              <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                CityFix Portal v2.4
              </span>
              <ThemeToggle showLabel />
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-900/[0.04] p-6 sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
