import { useState, useRef } from 'react'
import { Link, useOutletContext } from 'react-router-dom'

const REPORT_CATEGORIES = [
  {
    id: 'pothole',
    label: 'Pothole',
    office: 'RDA Western Province',
    severityLabel: 'Medium (6/10)',
    severityClass: 'bg-amber-100 text-amber-800',
    previewText: 'pothole',
    confidence: 92,
    bars: [
      { label: 'Pothole', pct: 92, primary: true },
      { label: 'Road damage', pct: 5, primary: false },
      { label: 'Other', pct: 3, primary: false },
    ],
  },
  {
    id: 'road-damage',
    label: 'Road damage',
    office: 'RDA Western Province',
    severityLabel: 'High (8/10)',
    severityClass: 'bg-red-100 text-red-700',
    previewText: 'road damage',
    confidence: 88,
    bars: [
      { label: 'Road damage', pct: 88, primary: true },
      { label: 'Pothole', pct: 8, primary: false },
      { label: 'Other', pct: 4, primary: false },
    ],
  },
  {
    id: 'water-leak',
    label: 'Water leak',
    office: 'NWSDB Colombo Region',
    severityLabel: 'High (7/10)',
    severityClass: 'bg-red-100 text-red-700',
    previewText: 'water leak',
    confidence: 94,
    bars: [
      { label: 'Water leak', pct: 94, primary: true },
      { label: 'Drain blockage', pct: 4, primary: false },
      { label: 'Other', pct: 2, primary: false },
    ],
  },
  {
    id: 'garbage-dump',
    label: 'Garbage dump',
    office: 'Colombo Municipal Council',
    severityLabel: 'Medium (5/10)',
    severityClass: 'bg-amber-100 text-amber-800',
    previewText: 'garbage dump',
    confidence: 90,
    bars: [
      { label: 'Garbage dump', pct: 90, primary: true },
      { label: 'Drain blockage', pct: 6, primary: false },
      { label: 'Other', pct: 4, primary: false },
    ],
  },
  {
    id: 'drain-blockage',
    label: 'Drain blockage',
    office: 'Colombo Municipal Council',
    severityLabel: 'Medium (6/10)',
    severityClass: 'bg-amber-100 text-amber-800',
    previewText: 'drain blockage',
    confidence: 86,
    bars: [
      { label: 'Drain blockage', pct: 86, primary: true },
      { label: 'Water leak', pct: 9, primary: false },
      { label: 'Other', pct: 5, primary: false },
    ],
  },
  {
    id: 'broken-streetlight',
    label: 'Broken streetlight',
    office: 'CEB Colombo South',
    severityLabel: 'Medium (5/10)',
    severityClass: 'bg-amber-100 text-amber-800',
    previewText: 'streetlight',
    confidence: 91,
    bars: [
      { label: 'Broken streetlight', pct: 91, primary: true },
      { label: 'Fallen tree', pct: 5, primary: false },
      { label: 'Other', pct: 4, primary: false },
    ],
  },
  {
    id: 'fallen-tree',
    label: 'Fallen tree',
    office: 'Colombo Municipal Council',
    severityLabel: 'Critical (9/10)',
    severityClass: 'bg-red-100 text-red-700',
    previewText: 'fallen tree',
    confidence: 89,
    bars: [
      { label: 'Fallen tree', pct: 89, primary: true },
      { label: 'Road damage', pct: 7, primary: false },
      { label: 'Other', pct: 4, primary: false },
    ],
  },
  {
    id: 'other',
    label: 'Other',
    office: 'Colombo Municipal Council',
    severityLabel: 'Low (3/10)',
    severityClass: 'bg-emerald-100 text-emerald-700',
    previewText: 'civic issue',
    confidence: 75,
    bars: [
      { label: 'Other', pct: 75, primary: true },
      { label: 'Road damage', pct: 15, primary: false },
      { label: 'Garbage dump', pct: 10, primary: false },
    ],
  },
]

const REPORT_I18N = {
  en: {
    title: 'Report an issue',
    subtitle: 'Add a photo and we will detect the problem and send it to the right office.',
    photoStep: '1. Photo',
    takePhoto: 'Take photo',
    uploadFromDevice: 'Upload from device',
    photoTip: 'Clear, well-lit photos help the AI detect the issue faster.',
    categoryStep: '2. Category',
    willBeSentTo: 'Will be sent to:',
    severity: 'Severity:',
    categoryTip: 'Not right? Pick another category and the office updates automatically.',
    descStep: '3. Description (optional)',
    descPlaceholder: 'Anything that helps the crew, for example: near the bus stop, about 30 cm wide',
    locationTitle: 'Location',
    adjustPin: 'Adjust pin on map',
    doneAdjusting: 'Done adjusting pin',
    submitReport: 'Submit report',
    upvoteExisting: 'Upvote existing report',
    submitAsNew: 'Submit as new',
  },
  si: {
    title: 'ගැටලුවක් වාර්තා කරන්න',
    subtitle: 'ඡායාරූපයක් එක් කරන්න — අපි ගැටලුව හඳුනාගෙන නිවැරදි කාර්යාලයට යොමු කරන්නෙමු.',
    photoStep: '1. ඡායාරූපය',
    takePhoto: 'ඡායාරූපයක් ගන්න',
    uploadFromDevice: 'උපාංගයෙන් උඩුගත කරන්න',
    photoTip: 'පැහැදිලි, හොඳ ආලෝකයක් ඇති ඡායාරූප AI හඳුනාගැනීම වේගවත් කරයි.',
    categoryStep: '2. ප්‍රවර්ගය',
    willBeSentTo: 'යොමු කරන කාර්යාලය:',
    severity: 'බරපතලකම:',
    categoryTip: 'නිවැරදි නොවේද? වෙනත් ප්‍රවර්ගයක් තෝරන්න, කාර්යාලය ස්වයංක්‍රීයව යාවත්කාලීන වේ.',
    descStep: '3. විස්තරය (විකල්ප)',
    descPlaceholder: 'කණ්ඩායමට උදව් වන ඕනෑම දෙයක්, උදා: බස් නැවතුම අසල, සෙ.මී. 30ක් පමණ පළල',
    locationTitle: 'ස්ථානය',
    adjustPin: 'සිතියමේ ස්ථානය වෙනස් කරන්න',
    doneAdjusting: 'ස්ථානය තහවුරු කරන්න',
    submitReport: 'වාර්තාව යොමු කරන්න',
    upvoteExisting: 'පවතින වාර්තාවට මනාප දෙන්න',
    submitAsNew: 'නව වාර්තාවක් ලෙස යොමු කරන්න',
  },
  ta: {
    title: 'சிக்கலைப் புகாரளிக்கவும்',
    subtitle: 'புகைப்படத்தைச் சேர்க்கவும் — நாங்கள் சிக்கலைக் கண்டறிந்து சரியான அலுவலகத்திற்கு அனுப்புவோம்.',
    photoStep: '1. புகைப்படம்',
    takePhoto: 'புகைப்படம் எடு',
    uploadFromDevice: 'சாதனத்திலிருந்து பதிவேற்று',
    photoTip: 'தெளிவான, நல்ல வெளிச்சம் கொண்ட புகைப்படங்கள் AI கண்டறிதலை விரைவுபடுத்தும்.',
    categoryStep: '2. வகை',
    willBeSentTo: 'அனுப்பப்படும் அலுவலகம்:',
    severity: 'தீவிரம்:',
    categoryTip: 'சரியில்லையா? வேறொரு வகையைத் தேர்ந்தெடுக்கவும், அலுவலகம் தானாக மாறும்.',
    descStep: '3. விளக்கம் (விருப்பத்திற்குரியது)',
    descPlaceholder: 'குழுவிற்கு உதவும் விவரங்கள், எ.கா: பேருந்து நிறுத்தம் அருகே, சுமார் 30 செ.மீ அகலம்',
    locationTitle: 'இடம்',
    adjustPin: 'வரைபடத்தில் இடத்தை மாற்று',
    doneAdjusting: 'இடத்தை உறுதிப்படுத்து',
    submitReport: 'புகாரைச் சமர்ப்பிக்கவும்',
    upvoteExisting: 'ஏற்கனவே உள்ள புகாரை ஆதரிக்கவும்',
    submitAsNew: 'புதியதாகச் சமர்ப்பி',
  },
}

export default function ReportIssue() {
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const t = REPORT_I18N[lang] || REPORT_I18N.en

  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)

  const [selectedCatId, setSelectedCatId] = useState('pothole')
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState(null)
  const [description, setDescription] = useState('')

  // Pin position on the 360x190 mini street grid
  const [pinPos, setPinPos] = useState({ x: 252, y: 88 })
  const [adjustingPin, setAdjustingPin] = useState(false)
  const [gpsCoords, setGpsCoords] = useState({ lat: 6.8905, lng: 79.9183 })

  // Duplicate banner state
  const [duplicateAction, setDuplicateAction] = useState(null) // null | 'upvoted' | 'new'
  const [existingUpvotes, setExistingUpvotes] = useState(12)

  // Submission confirmation modal
  const [submittedTicket, setSubmittedTicket] = useState(null)

  const activeCategory =
    REPORT_CATEGORIES.find((c) => c.id === selectedCatId) || REPORT_CATEGORIES[0]

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setUploadedPhotoUrl(url)
  }

  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const relX = ((e.clientX - rect.left) / rect.width) * 360
    const relY = ((e.clientY - rect.top) / rect.height) * 190
    const clampedX = Math.max(20, Math.min(340, Math.round(relX)))
    const clampedY = Math.max(20, Math.min(170, Math.round(relY)))
    setPinPos({ x: clampedX, y: clampedY })

    // Adjust mock GPS coordinates slightly relative to default
    const dLat = ((88 - clampedY) / 190) * 0.004
    const dLng = ((clampedX - 252) / 360) * 0.006
    setGpsCoords({
      lat: Number((6.8905 + dLat).toFixed(4)),
      lng: Number((79.9183 + dLng).toFixed(4)),
    })
  }

  const handleUpvoteExisting = () => {
    if (duplicateAction !== 'upvoted') {
      setExistingUpvotes((n) => n + 1)
      setDuplicateAction('upvoted')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const randomNum = Math.floor(4000 + Math.random() * 5000)
    setSubmittedTicket({
      id: `CF-2026-${randomNum}`,
      category: activeCategory.label,
      office: activeCategory.office,
      severity: activeCategory.severityLabel,
      location: 'Pannipitiya Rd, Sri Jayawardenepura Kotte',
      coords: `${gpsCoords.lat.toFixed(4)} N, ${gpsCoords.lng.toFixed(4)} E`,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      {/* Page Title */}
      <div className="mb-5">
        <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
          {t.title}
        </h1>
        <p className="text-sm text-slate-500 mt-1">{t.subtitle}</p>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (~60% / 7 cols): Photo, Category, Description */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* 1. Photo Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 mb-3.5">
              {t.photoStep}
            </h2>

            <div className="w-full max-w-[360px]">
              {/* Photo Preview Box with AI Detection Bounding Box */}
              <div className="w-full h-[200px] rounded-xl bg-[#cbd5e1]/85 relative overflow-hidden flex items-center justify-center">
                {uploadedPhotoUrl && (
                  <img
                    src={uploadedPhotoUrl}
                    alt="Uploaded issue preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}

                {/* AI Detection Bounding Box Overlay */}
                <div className="relative z-10 flex flex-col items-start">
                  <span className="bg-[#0f766e] text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-t-md shadow-2xs">
                    {activeCategory.label} {activeCategory.confidence}%
                  </span>
                  <div
                    className={`w-[180px] h-[82px] border-2 border-[#0f766e] rounded-b-md rounded-tr-md flex items-center justify-center px-3 text-center ${
                      uploadedPhotoUrl ? 'bg-[#0f766e]/10' : 'bg-transparent'
                    }`}
                  >
                    {!uploadedPhotoUrl && (
                      <span className="text-xs font-medium text-slate-700">
                        Photo preview: {activeCategory.previewText}
                      </span>
                    )}
                  </div>
                </div>

                {uploadedPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setUploadedPhotoUrl(null)}
                    className="absolute top-2 right-2 z-20 bg-slate-900/70 hover:bg-slate-900 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5 mt-3.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="w-full h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                  <span>{t.takePhoto}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-11 rounded-xl bg-white hover:bg-slate-50 border border-dashed border-slate-300 text-slate-800 font-semibold text-sm inline-flex items-center justify-center transition-colors"
                >
                  {t.uploadFromDevice}
                </button>
              </div>

              <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">{t.photoTip}</p>
            </div>
          </section>

          {/* 2. Category Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">
                {t.categoryStep}
              </h2>
              <span className="bg-[#ccfbf1]/85 text-[#0f766e] text-xs font-semibold px-3 py-1 rounded-full">
                AI suggested: {activeCategory.label}, {activeCategory.confidence}% confidence
              </span>
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {REPORT_CATEGORIES.map((cat) => {
                const isActive = cat.id === selectedCatId
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] transition-colors ${
                      isActive
                        ? 'bg-[#ccfbf1]/70 text-[#0f766e] border-[1.5px] border-[#0f766e] font-semibold'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>

            {/* AI Confidence Progress Bars */}
            <div className="mt-4 space-y-2">
              {activeCategory.bars.map((bar) => (
                <div key={bar.label} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-xs">
                  <span className="text-slate-600 font-medium truncate">{bar.label}</span>
                  <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        bar.primary ? 'bg-[#0f766e]' : 'bg-slate-500'
                      }`}
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="text-right font-bold text-slate-800">{bar.pct}%</span>
                </div>
              ))}
            </div>

            {/* Routed Authority & Severity */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-1 text-xs sm:text-[13px] text-slate-600">
              <div>
                {t.willBeSentTo}{' '}
                <strong className="font-bold text-slate-900">{activeCategory.office}</strong>
              </div>
              <div className="flex items-center gap-1.5">
                <span>{t.severity}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${activeCategory.severityClass}`}
                >
                  {activeCategory.severityLabel}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 mt-2.5">{t.categoryTip}</p>
          </section>

          {/* 3. Description (optional) Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <label
              htmlFor="issue-description"
              className="block text-sm sm:text-[15px] font-bold text-slate-900 mb-3"
            >
              {t.descStep}
            </label>
            <textarea
              id="issue-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={t.descPlaceholder}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e] resize-y"
            />
          </section>
        </div>

        {/* RIGHT COLUMN (~40% / 5 cols): Location, Duplicate Alert, Submit */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Location Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">
                {t.locationTitle}
              </h2>
              {adjustingPin && (
                <span className="text-[11px] font-semibold text-[#0f766e] bg-[#ccfbf1]/80 px-2.5 py-0.5 rounded-full">
                  Click map to move pin
                </span>
              )}
            </div>

            {/* Mini 3x3 Street Grid Map */}
            <div
              onClick={handleMapClick}
              className={`w-full h-[200px] sm:h-[220px] rounded-xl overflow-hidden bg-white relative select-none ${
                adjustingPin
                  ? 'cursor-crosshair ring-2 ring-[#0f766e]/40'
                  : 'cursor-pointer'
              }`}
              title="Click anywhere on the map to adjust the pin"
            >
              <svg
                viewBox="0 0 360 190"
                className="w-full h-full"
                preserveAspectRatio="xMidYMid slice"
                role="img"
                aria-label="Issue location pin map"
              >
                <rect x="0" y="0" width="360" height="190" fill="#ffffff" />

                {/* 3x3 Light Grey City Blocks */}
                <g fill="#e5eaef">
                  {/* Row 1 */}
                  <rect x="0" y="0" width="112" height="54" rx="4" />
                  <rect x="122" y="0" width="122" height="54" rx="4" />
                  <rect x="254" y="0" width="106" height="54" rx="4" />

                  {/* Row 2 */}
                  <rect x="0" y="64" width="112" height="62" rx="4" />
                  <rect x="122" y="64" width="122" height="62" rx="4" />
                  <rect x="254" y="64" width="106" height="62" rx="4" />

                  {/* Row 3 */}
                  <rect x="0" y="136" width="112" height="54" rx="4" />
                  <rect x="122" y="136" width="122" height="54" rx="4" />
                  <rect x="254" y="136" width="106" height="54" rx="4" />
                </g>

                {/* Red Location Pin with soft red halo */}
                <g className="transition-all duration-150">
                  <circle cx={pinPos.x} cy={pinPos.y} r="24" fill="#dc2626" fillOpacity="0.2" />
                  <circle
                    cx={pinPos.x}
                    cy={pinPos.y}
                    r="9.5"
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                </g>
              </svg>
            </div>

            {/* Address & GPS Details */}
            <div className="mt-3.5">
              <div className="text-xs sm:text-[13px] font-bold text-slate-900">
                Pannipitiya Rd, Sri Jayawardenepura Kotte
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {gpsCoords.lat.toFixed(4)} N, {gpsCoords.lng.toFixed(4)} E · GPS accurate to 8 m
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAdjustingPin((prev) => !prev)}
              className="mt-3.5 text-xs sm:text-[13px] font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline transition-colors"
            >
              {adjustingPin ? t.doneAdjusting : t.adjustPin}
            </button>
          </section>

          {/* Similar Issue Alert Banner */}
          {duplicateAction !== 'new' && (
            <section className="bg-[#fef3c7]/80 border border-[#f59e0b]/60 rounded-2xl p-4 sm:p-5">
              <div className="flex items-start gap-2.5">
                {/* Warning Triangle Icon */}
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#92400e"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-[#78350f]">
                    Similar issue reported 15 m away
                  </h3>
                  <p className="text-xs text-[#92400e] mt-1 leading-relaxed">
                    Pothole on Pannipitiya Rd, {existingUpvotes} upvotes, status Assigned.
                    Upvoting helps the crew prioritise it.
                  </p>
                </div>
              </div>

              {duplicateAction === 'upvoted' ? (
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 bg-white/75 border border-amber-300/80 rounded-xl px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#78350f]">
                    ✓ Upvoted existing report ({existingUpvotes} upvotes)
                  </span>
                  <Link
                    to="/citizen/home"
                    className="font-bold text-[#0f766e] hover:underline"
                  >
                    View nearby →
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 mt-3.5">
                  <button
                    type="button"
                    onClick={handleUpvoteExisting}
                    className="px-4 py-2.5 rounded-xl bg-[#92400e] hover:bg-[#78350f] text-white font-semibold text-xs sm:text-[13px] shadow-2xs transition-colors"
                  >
                    {t.upvoteExisting}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateAction('new')}
                    className="px-4 py-2.5 rounded-xl bg-white/75 hover:bg-white border border-[#92400e]/40 text-[#78350f] font-semibold text-xs sm:text-[13px] transition-colors"
                  >
                    {t.submitAsNew}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Primary Submit Report CTA */}
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-sm sm:text-[15px] shadow-xs transition-colors"
          >
            {t.submitReport}
          </button>
        </div>
      </div>

      {/* Submission Confirmation Modal */}
      {submittedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSubmittedTicket(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3.5">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900">Report submitted!</h3>
            <p className="text-sm text-slate-500 mt-1">
              We have routed your report to the responsible authority and will notify you when a crew is dispatched.
            </p>

            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 my-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Reference ID</span>
                <span className="font-bold text-slate-900">{submittedTicket.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Category</span>
                <span className="font-semibold text-slate-800">{submittedTicket.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Sent to</span>
                <span className="font-semibold text-[#0f766e]">{submittedTicket.office}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">GPS</span>
                <span className="font-medium text-slate-700">{submittedTicket.coords}</span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Link
                to="/citizen/reports"
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm text-center transition-colors"
              >
                Track in My reports
              </Link>
              <Link
                to="/citizen/home"
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50 text-center transition-colors"
              >
                Home
              </Link>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}
