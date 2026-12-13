import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import CityHeatmap from '../../components/CityHeatmap.jsx'
import { changeLanguage } from '../../utils/translator.js'
import {
  CATEGORIES,
  TIMEFRAMES,
  HOTSPOTS,
  LEADERBOARD,
  CATEGORY_STATS,
  I18N,
} from '../../data/dashboardData.js'

export default function PublicDashboard() {
  const [lang, setLang] = useState(() => localStorage.getItem('cityfix_lang') || 'en')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [timeframe, setTimeframe] = useState('30d')
  const [selectedArea, setSelectedArea] = useState(null)

  const handleLanguageChange = (newLang) => {
    setLang(newLang)
    changeLanguage(newLang)
  }

  const t = I18N[lang] || I18N.en

  // Category statistics adjusted by category
  const stats = CATEGORY_STATS[selectedCategory] || CATEGORY_STATS.all

  // Hotspots with adjusted numbers based on selected category
  const currentHotspots = HOTSPOTS.map((spot) => {
    let factor = 1.0
    if (selectedCategory !== 'all') {
      const issueText = spot.primaryIssue.toLowerCase()
      const match =
        (selectedCategory === 'potholes' && (issueText.includes('road') || issueText.includes('pothole'))) ||
        (selectedCategory === 'water' && issueText.includes('water')) ||
        (selectedCategory === 'garbage' && issueText.includes('garbage')) ||
        (selectedCategory === 'streetlight' && issueText.includes('light'))
      factor = match ? 1.15 : 0.6
    }
    const scaledOpen = Math.max(2, Math.round(spot.openIssues * factor))

    return {
      ...spot,
      openIssues: scaledOpen,
    }
  })

  // Gauge parameters for score circle (radius = 23, circumference ≈ 144.5)
  const radius = 23
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (stats.score / 100) * circumference

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 antialiased flex flex-col font-sans">
      {/* Top Navbar - Full Screen Width */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-2.5 flex items-center justify-between gap-4">
          {/* Logo & Subtitle */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[11px] bg-gradient-to-br from-[#14b8a6] to-[#0f766e] flex items-center justify-center text-white shadow-xs shadow-teal-900/15 group-hover:scale-[1.03] transition-transform">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">CityFix LK</span>
              <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                {t.smartCityDashboard}
              </span>
            </div>
          </Link>

          {/* Right Header Navigation */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher Buttons */}
            <div className="flex items-center rounded-[8px] border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-0.5 rounded-[6px] transition-colors ${
                  lang === 'en'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="English"
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('si')}
                className={`px-2.5 py-0.5 rounded-[6px] transition-colors ${
                  lang === 'si'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Sinhala"
              >
                සිං
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-2.5 py-0.5 rounded-[6px] transition-colors ${
                  lang === 'ta'
                    ? 'bg-[#0f766e] text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Tamil"
              >
                த
              </button>
            </div>

            {/* Log In Button */}
            <Link
              to="/login"
              className="min-h-9 px-3.5 sm:px-4 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm inline-flex items-center transition-colors"
            >
              {t.login}
            </Link>

            {/* Report an Issue Button */}
            <Link
              to="/citizen/report"
              className="min-h-9 px-4 sm:px-5 rounded-[10px] bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm inline-flex items-center shadow-xs transition-colors"
            >
              <span>{t.reportIssue}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area - Full Screen Width */}
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 sm:py-5 flex-1 flex flex-col justify-start">
        {/* Title & Filter Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-slate-900 leading-tight">
              {t.headline}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {t.subheadline}
            </p>
          </div>

          {/* Period Filter Dropdown */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs font-medium text-slate-500">{t.period}:</span>
            <div className="relative">
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="appearance-none bg-white border border-slate-200 rounded-lg px-3 py-1.5 pr-7 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 cursor-pointer"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf.id} value={tf.id}>
                    {tf.label}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* Left Column: Map Card (~65% / 8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 sm:p-5">
            {/* Category Filter Pills Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-2.5 scrollbar-none">
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`whitespace-nowrap px-3.5 py-1 rounded-full text-xs transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white font-semibold shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {t[cat.id === 'all' ? 'allIssues' : cat.id === 'water' ? 'waterLeak' : cat.id] || cat.label}
                  </button>
                )
              })}
            </div>

            {/* City Heatmap Visualizer */}
            <CityHeatmap
              hotspots={currentHotspots}
              activeCategory={selectedCategory}
              onSelectArea={(spot) => setSelectedArea(spot)}
              selectedArea={selectedArea}
            />

            {/* Legend Bar */}
            <div className="flex flex-wrap items-center gap-5 mt-3 pt-2.5 border-t border-slate-100 text-xs font-medium text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                <span>{t.manyOpenIssues}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                <span>{t.someOpenIssues}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                <span>{t.fewOpenIssues}</span>
              </div>
            </div>
          </div>

          {/* Right Column: 3 Metric Cards (~35% / 4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-3 sm:gap-3.5">
            {/* Card 1: Smart City Development Score */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 sm:p-4 flex items-center gap-3.5 hover:shadow-md transition-shadow">
              {/* Circular Gauge */}
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-14 h-14 -rotate-90 transform" viewBox="0 0 54 54">
                  {/* Track Circle */}
                  <circle
                    cx="27"
                    cy="27"
                    r={radius}
                    stroke="#e2e8f0"
                    strokeWidth="4.5"
                    fill="transparent"
                  />
                  {/* Progress Circle */}
                  <circle
                    cx="27"
                    cy="27"
                    r={radius}
                    stroke="#0f766e"
                    strokeWidth="4.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                    {stats.score}
                  </span>
                </div>
              </div>

              {/* Text Info */}
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-slate-900 text-[13px] sm:text-[14px] leading-snug">
                  {t.smartCityScore}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-normal">
                  {t.scoreDesc}
                </p>
              </div>
            </div>

            {/* Card 2: Issues Resolved */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 sm:p-4">
              <span className="text-xs font-semibold text-slate-500 tracking-wide block">
                {t.issuesResolved}
              </span>
              <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight my-1">
                {stats.resolvedRate}
              </div>
              {/* Green Progress Bar */}
              <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#10b981] transition-all duration-700 ease-out"
                  style={{ width: `${stats.resolvedRateNum}%` }}
                />
              </div>
            </div>

            {/* Card 3: Average Resolution Time */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 sm:p-4">
              <span className="text-xs font-semibold text-slate-500 tracking-wide block">
                {t.avgResolutionTime}
              </span>
              <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight mt-1">
                {stats.avgTime}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section: Department Performance Leaderboard */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 mt-3.5 sm:mt-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-2.5 sm:mb-3">
            {t.leaderboardTitle}
          </h2>

          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-100 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-3 sm:px-4 w-16">{t.rank}</th>
                  <th className="py-2.5 px-3 sm:px-4">{t.office}</th>
                  <th className="py-2.5 px-3 sm:px-4">{t.avgTurnaround}</th>
                  <th className="py-2.5 px-3 sm:px-4 text-right sm:text-left">{t.resolutionRate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {LEADERBOARD.map((item) => (
                  <tr
                    key={item.rank}
                    className="hover:bg-slate-50/70 transition-colors group"
                  >
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 font-bold text-slate-900">
                      {item.rank}
                    </td>
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 font-semibold text-slate-800 group-hover:text-[#0f766e] transition-colors">
                      {item.office}
                    </td>
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-slate-600">
                      {item.avgTurnaround}
                    </td>
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-right sm:text-left">
                      <span className="font-semibold text-slate-900 inline-block min-w-10">
                        {item.resolutionRate}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Area Detail Popover / Modal (if clicked) */}
        {selectedArea && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: selectedArea.color }}
                  />
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900">{selectedArea.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 my-3 sm:my-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase">Open issues</span>
                  <div className="text-lg sm:text-xl font-bold text-red-600 mt-0.5">{selectedArea.openIssues}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase">Resolved</span>
                  <div className="text-lg sm:text-xl font-bold text-emerald-600 mt-0.5">{selectedArea.resolvedIssues}</div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 mb-5">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-500">Average resolution</span>
                  <span className="font-semibold text-slate-800">{selectedArea.avgResolution}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-500">Primary issue</span>
                  <span className="font-semibold text-slate-800">{selectedArea.primaryIssue}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="font-medium text-slate-500">Authorities in charge</span>
                  <span className="font-semibold text-slate-800">{selectedArea.departments?.join(', ')}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to="/citizen/report"
                  className="flex-1 py-2 px-3 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs text-center transition-colors shadow-2xs"
                >
                  <span>{`Report issue in ${selectedArea.name}`}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="py-2 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
