import authCityBg from '../assets/auth-city-bg.svg'

// Split screen used by Login and Register: atmospheric civic background panel + form panel.
export default function AuthShell({ headline, text, footer, bgImage = authCityBg, children }) {
  return (
    <div className="min-h-screen flex flex-wrap">
      <div className="relative flex-[1_1_560px] min-w-0 bg-brand text-white p-10 sm:p-16 flex flex-col justify-between gap-12 overflow-hidden">
        {/* Background Image */}
        <img
          src={bgImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
        />
        {/* Teal Gradient Overlay for crisp text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#0f766e]/80 via-[#0f766e]/65 to-[#042f2e]/85 pointer-events-none"
        />

        {/* Foreground Brand Content */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-[14px] bg-white flex items-center justify-center shadow-sm">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
          </div>
          <span className="text-[22px] font-bold tracking-tight">CityFix LK</span>
        </div>

        <div className="relative z-10 max-w-[520px] flex flex-col gap-5">
          <h1 className="text-4xl sm:text-[56px] sm:leading-[60px] font-bold tracking-[-1.5px] drop-shadow-xs">
            {headline}
          </h1>
          <p className="text-base sm:text-lg leading-7 text-brand-soft">{text}</p>
        </div>

        <p className="relative z-10 text-sm text-brand-soft">{footer}</p>
      </div>

      <div className="flex-[1_1_520px] min-w-0 bg-surface px-8 sm:px-12 py-10 flex items-center justify-center">
        <div className="w-full max-w-[420px]">{children}</div>
      </div>
    </div>
  )
}
