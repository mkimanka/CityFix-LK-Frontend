import { useState, useRef, useEffect } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import CameraCaptureModal from '../../components/CameraCaptureModal.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { classifyTicketPhoto, createTicket, fetchNearbyTickets, upvoteTicket } from '../../api/tickets.js'
import { formatAccuracy, getAccuratePosition, searchSriLankaPlace } from '../../utils/geolocation.js'

async function dataUrlToFile(dataUrl, filename = 'capture.jpg') {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return new File([blob], filename, { type: blob.type || 'image/jpeg' })
}

const API_CATEGORY_MAP = {
  pothole: 'Pothole',
  'road-damage': 'Pothole',
  'water-leak': 'Water leak',
  'garbage-dump': 'Garbage',
  'drain-blockage': 'Garbage',
  'broken-streetlight': 'Streetlight',
  'fallen-tree': 'Fallen tree',
  other: 'Garbage',
}

const AI_CATEGORY_TO_ID = {
  Pothole: 'pothole',
  'Water leak': 'water-leak',
  Garbage: 'garbage-dump',
  Streetlight: 'broken-streetlight',
  'Fallen tree': 'fallen-tree',
}

const DEPT_DISPLAY_NAMES = {
  RDA: 'RDA (Road Development Authority)',
  NWSDB: 'NWSDB (Water & Drainage Board)',
  CEB: 'CEB (Ceylon Electricity Board)',
  CMC: 'Municipal / Urban Council',
}

const PRIORITY_BADGE_CLASS = {
  Critical: 'bg-red-100 text-red-700',
  High: 'bg-orange-100 text-orange-800',
  Medium: 'bg-amber-100 text-amber-800',
  Low: 'bg-emerald-100 text-emerald-700',
}

function formatNominatimAddress(data, lat, lng) {
  const addr = data?.address || {}
  const primary =
    addr.road ||
    addr.pedestrian ||
    addr.footway ||
    addr.amenity ||
    addr.building ||
    addr.neighbourhood ||
    addr.suburb ||
    addr.village
  const area =
    addr.suburb ||
    addr.town ||
    addr.city ||
    addr.municipality ||
    addr.state_district
  const unique = [...new Set([primary, area].filter(Boolean))]
  if (unique.length > 0) return unique.join(', ')
  if (data?.display_name) {
    return data.display_name
      .split(',')
      .slice(0, 2)
      .map((s) => s.trim())
      .join(', ')
  }
  return `Pinned location (${lat.toFixed(4)} N, ${lng.toFixed(4)} E)`
}

function LocationClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

function MapCenterController({ lat, lng, panTrigger }) {
  const map = useMap()
  useEffect(() => {
    if (panTrigger > 0) {
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true })
    }
  }, [map, lat, lng, panTrigger])
  return null
}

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
  const { user } = useAuth()
  const outletCtx = useOutletContext() || {}
  const lang = outletCtx.lang || 'en'
  const t = REPORT_I18N[lang] || REPORT_I18N.en

  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)

  const [selectedCatId, setSelectedCatId] = useState('pothole')
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [description, setDescription] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // GPS pin coordinates on Leaflet map (default: Pannipitiya Rd, Kotte)
  const [adjustingPin, setAdjustingPin] = useState(false)
  const [gpsCoords, setGpsCoords] = useState({ lat: 6.8905, lng: 79.9183 })
  const [locationAddress, setLocationAddress] = useState(
    'Pannipitiya Rd, Sri Jayawardenepura Kotte'
  )
  const [gpsAccuracy, setGpsAccuracy] = useState(null)
  const [gpsNotice, setGpsNotice] = useState('')
  const [locatingGps, setLocatingGps] = useState(false)
  const [placeQuery, setPlaceQuery] = useState('')
  const [placeResults, setPlaceResults] = useState([])
  const [searchingPlace, setSearchingPlace] = useState(false)
  const [isLookingUpAddress, setIsLookingUpAddress] = useState(false)
  const [panTrigger, setPanTrigger] = useState(0)
  const geocodeAbortRef = useRef(null)

  // Duplicate banner state (live from GET /api/tickets/nearby within 100 m)
  const [nearbyMatch, setNearbyMatch] = useState(null)
  const [duplicateAction, setDuplicateAction] = useState(null) // null | 'upvoted' | 'new'
  const [existingUpvotes, setExistingUpvotes] = useState(0)
  const [upvotingExisting, setUpvotingExisting] = useState(false)

  // Live camera capture modal state
  const [cameraOpen, setCameraOpen] = useState(false)

  // Live YOLOv8 AI preview state
  const [aiResult, setAiResult] = useState(null)
  const [classifyingAi, setClassifyingAi] = useState(false)
  const [manualCategoryOverride, setManualCategoryOverride] = useState(false)

  // Submission confirmation modal
  const [submittedTicket, setSubmittedTicket] = useState(null)

  useEffect(() => {
    let cancelled = false
    const apiCategory = API_CATEGORY_MAP[selectedCatId] || 'Pothole'
    fetchNearbyTickets({ lat: gpsCoords.lat, lng: gpsCoords.lng, radius: 100 })
      .then((rows) => {
        if (cancelled) return
        const match = Array.isArray(rows)
          ? rows.find((r) => r.category === apiCategory) || null
          : null
        setNearbyMatch(match)
        setExistingUpvotes(match?.upvotes ?? 0)
        setDuplicateAction(null)
      })
      .catch(() => {
        if (!cancelled) setNearbyMatch(null)
      })
    return () => { cancelled = true }
  }, [gpsCoords.lat, gpsCoords.lng, selectedCatId])

  useEffect(() => {
    return () => {
      geocodeAbortRef.current?.abort()
    }
  }, [])

  const activeCategory =
    REPORT_CATEGORIES.find((c) => c.id === selectedCatId) || REPORT_CATEGORIES[0]

  const runAiClassify = async (file) => {
    if (!file) return
    setClassifyingAi(true)
    setAiResult(null)
    setManualCategoryOverride(false)
    try {
      const res = await classifyTicketPhoto(file)
      setAiResult(res)
      if (!res?.fallback && res?.category && AI_CATEGORY_TO_ID[res.category]) {
        setSelectedCatId(AI_CATEGORY_TO_ID[res.category])
      }
    } catch {
      setAiResult({ fallback: true, detections: [] })
    } finally {
      setClassifyingAi(false)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setUploadedPhotoUrl(url)
    setPhotoFile(file)
    setSubmitError('')
    runAiClassify(file)
  }

  const handleCameraCapture = async (dataUrl) => {
    setUploadedPhotoUrl(dataUrl)
    setSubmitError('')
    try {
      const file = await dataUrlToFile(dataUrl, `cityfix-${Date.now()}.jpg`)
      setPhotoFile(file)
      runAiClassify(file)
    } catch {
      setSubmitError('Failed to process captured photo. Please try uploading from device.')
    }
  }

  const handleResetPhoto = () => {
    setUploadedPhotoUrl(null)
    setPhotoFile(null)
    setAiResult(null)
    setClassifyingAi(false)
    setManualCategoryOverride(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const reverseGeocode = async (lat, lng) => {
    geocodeAbortRef.current?.abort()
    const controller = new AbortController()
    geocodeAbortRef.current = controller
    setIsLookingUpAddress(true)

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        }
      )
      if (!res.ok) throw new Error('Reverse geocode failed')
      const data = await res.json()
      setLocationAddress(formatNominatimAddress(data, lat, lng))
    } catch (err) {
      if (err.name === 'AbortError') return
      setLocationAddress(`Pinned location (${lat.toFixed(4)} N, ${lng.toFixed(4)} E)`)
    } finally {
      if (!controller.signal.aborted) {
        setIsLookingUpAddress(false)
      }
    }
  }

  const updatePinCoords = (lat, lng, shouldPan = false, manual = true) => {
    const roundedLat = Number(lat.toFixed(5))
    const roundedLng = Number(lng.toFixed(5))
    setGpsCoords({ lat: roundedLat, lng: roundedLng })
    if (manual) {
      setGpsAccuracy(null)
      setGpsNotice('')
    }
    if (shouldPan) setPanTrigger((n) => n + 1)
    reverseGeocode(roundedLat, roundedLng)
  }

  const handleUseCurrentLocation = async () => {
    if (locatingGps) return
    setGpsNotice('')
    setLocatingGps(true)
    setIsLookingUpAddress(true)
    try {
      const pos = await getAccuratePosition({ desiredAccuracyM: 35, maxWaitMs: 4000 })
      setGpsAccuracy(pos.accuracy)
      updatePinCoords(pos.lat, pos.lng, true, false)
      if (pos.accuracy > 150) {
        setGpsNotice(
          `Browser location is approximate (${formatAccuracy(pos.accuracy)} — laptop/desktop Wi-Fi/IP estimate). Search your road above or click the map to pin the exact spot.`
        )
      }
    } catch (err) {
      setIsLookingUpAddress(false)
      setGpsNotice(err.message || 'Could not detect GPS location.')
    } finally {
      setLocatingGps(false)
    }
  }

  const handlePlaceSearch = async () => {
    const q = placeQuery.trim()
    if (!q || searchingPlace) return
    setSearchingPlace(true)
    setGpsNotice('')
    try {
      const results = await searchSriLankaPlace(q)
      setPlaceResults(results)
      if (results.length === 0) {
        setGpsNotice(`No places found for "${q}" in Sri Lanka.`)
      } else if (results.length === 1) {
        updatePinCoords(results[0].lat, results[0].lng, true, true)
        setPlaceResults([])
      }
    } catch {
      setGpsNotice('Place search failed. Try clicking directly on the map.')
    } finally {
      setSearchingPlace(false)
    }
  }

  const handleUpvoteExisting = async () => {
    if (!nearbyMatch || duplicateAction === 'upvoted' || upvotingExisting) return
    setSubmitError('')
    setUpvotingExisting(true)
    try {
      const res = await upvoteTicket(nearbyMatch.id)
      setExistingUpvotes(res.upvotes)
      setDuplicateAction('upvoted')
    } catch (err) {
      setSubmitError(err.message || 'Failed to upvote existing report.')
    } finally {
      setUpvotingExisting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')

    if (!photoFile) {
      setSubmitError('Please take or upload a photo of the issue before submitting.')
      return
    }

    const apiCategory = API_CATEGORY_MAP[selectedCatId] || 'Pothole'
    const shortLoc = locationAddress.split(',')[0]?.trim()
    const generatedTitle = shortLoc
      ? `${activeCategory.label} at ${shortLoc}`
      : `${activeCategory.label} reported`

    setSubmitting(true)
    try {
      const res = await createTicket({
        photo: photoFile,
        lat: gpsCoords.lat,
        lng: gpsCoords.lng,
        category: apiCategory,
        title: generatedTitle,
        description: description.trim() || undefined,
        address: locationAddress,
        ward: user?.ward || undefined,
      })
      const ticket = res.ticket
      setSubmittedTicket({
        duplicate: Boolean(res.duplicate),
        id: ticket.code || `#${ticket.id}`,
        category: ticket.category || activeCategory.label,
        office: ticket.office || ticket.department_id || activeCategory.office,
        priority: ticket.priority,
        status: ticket.status,
        upvotes: ticket.upvotes,
        location: ticket.address || locationAddress,
        coords: `${Number(ticket.lat ?? gpsCoords.lat).toFixed(4)} N, ${Number(ticket.lng ?? gpsCoords.lng).toFixed(4)} E`,
      })
      handleResetPhoto()
      setDescription('')
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit report. Please try again.')
    } finally {
      setSubmitting(false)
    }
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

            <div className="w-full sm:max-w-[360px]">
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
                  {uploadedPhotoUrl ? (
                    <span
                      className={`text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-t-md shadow-2xs ${
                        classifyingAi
                          ? 'bg-slate-800/90'
                          : aiResult && !aiResult.fallback && aiResult.category
                            ? 'bg-[#0f766e]'
                            : 'bg-amber-600/90'
                      }`}
                    >
                      {classifyingAi
                        ? 'Analyzing with YOLOv8...'
                        : aiResult && !aiResult.fallback && aiResult.category
                          ? `${aiResult.category} ${aiResult.confidence}%`
                          : 'Select category below'}
                    </span>
                  ) : (
                    <span className="bg-slate-700/80 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-t-md shadow-2xs">
                      YOLOv8 AI ready
                    </span>
                  )}
                  <div
                    className={`w-[180px] h-[82px] border-2 rounded-b-md rounded-tr-md flex items-center justify-center px-3 text-center ${
                      uploadedPhotoUrl
                        ? 'border-[#0f766e] bg-[#0f766e]/10'
                        : 'border-slate-500/60 bg-transparent'
                    }`}
                  >
                    {!uploadedPhotoUrl && (
                      <span className="text-xs font-medium text-slate-700">
                        Upload or take a photo for live AI detection
                      </span>
                    )}
                  </div>
                </div>

                {uploadedPhotoUrl && (
                  <button
                    type="button"
                    onClick={handleResetPhoto}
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
                  onClick={() => setCameraOpen(true)}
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
              {classifyingAi ? (
                <span className="bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-1 rounded-full animate-pulse">
                  AI analyzing photo...
                </span>
              ) : aiResult && !aiResult.fallback && aiResult.category ? (
                <span className="bg-[#ccfbf1]/85 text-[#0f766e] text-xs font-semibold px-3 py-1 rounded-full">
                  {`AI detected: ${aiResult.category}, ${aiResult.confidence}% confidence`}
                </span>
              ) : aiResult?.fallback ? (
                <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-1 rounded-full">
                  No object detected — choose manually
                </span>
              ) : (
                <span className="bg-slate-100 text-slate-600 text-xs font-medium px-3 py-1 rounded-full">
                  Upload photo for live AI detection
                </span>
              )}
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {REPORT_CATEGORIES.map((cat) => {
                const isActive = cat.id === selectedCatId
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCatId(cat.id)
                      setManualCategoryOverride(true)
                    }}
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

            {/* AI Confidence Progress Bars (real YOLOv8 detections when photo is analyzed) */}
            {aiResult && Array.isArray(aiResult.detections) && aiResult.detections.length > 0 && (
              <div className="mt-4 space-y-2">
                {Object.values(
                  aiResult.detections.reduce((acc, det) => {
                    const name = det.class_name || det.raw_name || 'Issue'
                    if (!acc[name] || det.confidence > acc[name].confidence) {
                      acc[name] = { label: name, pct: Math.round(det.confidence) }
                    }
                    return acc
                  }, {})
                )
                  .sort((a, b) => b.pct - a.pct)
                  .map((bar, idx) => (
                    <div key={bar.label} className="grid grid-cols-[88px_1fr_38px] sm:grid-cols-[110px_1fr_42px] items-center gap-2.5 sm:gap-3 text-xs">
                      <span className="text-slate-600 font-medium truncate">{bar.label}</span>
                      <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            idx === 0 ? 'bg-[#0f766e]' : 'bg-slate-500'
                          }`}
                          style={{ width: `${Math.min(100, bar.pct)}%` }}
                        />
                      </div>
                      <span className="text-right font-bold text-slate-800">{bar.pct}%</span>
                    </div>
                  ))}
              </div>
            )}

            {/* Routed Authority & Severity */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-1 text-xs sm:text-[13px] text-slate-600">
              <div>
                {t.willBeSentTo}{' '}
                <strong className="font-bold text-slate-900">
                  {!manualCategoryOverride && aiResult && !aiResult.fallback && aiResult.departmentId
                    ? DEPT_DISPLAY_NAMES[aiResult.departmentId] || aiResult.departmentId
                    : activeCategory.office}
                </strong>
              </div>
              <div className="flex items-center gap-1.5">
                <span>{t.severity}</span>
                {!manualCategoryOverride && aiResult && !aiResult.fallback && aiResult.priority ? (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      PRIORITY_BADGE_CLASS[aiResult.priority] || activeCategory.severityClass
                    }`}
                  >
                    {`${aiResult.priority} (${aiResult.severity}/10)`}
                  </span>
                ) : (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${activeCategory.severityClass}`}
                  >
                    {activeCategory.severityLabel}
                  </span>
                )}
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

            {/* Search Road / Town Bar */}
            <div className="mb-3 relative">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handlePlaceSearch()
                    }
                  }}
                  placeholder="Search road or town (e.g., Malabe, Nugegoda)"
                  className="flex-1 min-w-0 h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
                />
                <button
                  type="button"
                  disabled={searchingPlace || !placeQuery.trim()}
                  onClick={handlePlaceSearch}
                  className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {searchingPlace ? '...' : 'Find'}
                </button>
              </div>
              {placeResults.length > 0 && (
                <div className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-md divide-y divide-slate-100 max-h-40 overflow-y-auto">
                  {placeResults.map((res, idx) => (
                    <button
                      key={`${res.lat}-${res.lng}-${idx}`}
                      type="button"
                      onClick={() => {
                        updatePinCoords(res.lat, res.lng, true, true)
                        setPlaceResults([])
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-teal-50/70 hover:text-[#0f766e] transition-colors cursor-pointer"
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive Leaflet Pin Picker Map */}
            <div
              className={`w-full h-[200px] sm:h-[220px] rounded-xl overflow-hidden bg-slate-100 relative isolate z-0 select-none border ${
                adjustingPin
                  ? 'ring-2 ring-[#0f766e]/50 border-[#0f766e]'
                  : 'border-slate-200/80'
              }`}
              title="Click on the map to adjust location"
            >
              <MapContainer
                center={[gpsCoords.lat, gpsCoords.lng]}
                zoom={16}
                minZoom={9}
                maxZoom={18}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapCenterController
                  lat={gpsCoords.lat}
                  lng={gpsCoords.lng}
                  panTrigger={panTrigger}
                />
                <LocationClickHandler onPick={(lat, lng) => updatePinCoords(lat, lng, false, true)} />
                <CircleMarker
                  center={[gpsCoords.lat, gpsCoords.lng]}
                  radius={20}
                  pathOptions={{
                    stroke: false,
                    fillColor: '#dc2626',
                    fillOpacity: 0.22,
                    interactive: false,
                  }}
                />
                <CircleMarker
                  center={[gpsCoords.lat, gpsCoords.lng]}
                  radius={9}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2.5,
                    fillColor: '#dc2626',
                    fillOpacity: 1,
                    interactive: false,
                  }}
                />
              </MapContainer>
            </div>

            {/* Address & GPS Details */}
            <div className="mt-3.5">
              <div className="text-xs sm:text-[13px] font-bold text-slate-900">
                <span>
                  {isLookingUpAddress ? 'Looking up address...' : locationAddress}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                <span>
                  {`${gpsCoords.lat.toFixed(5)} N, ${gpsCoords.lng.toFixed(5)} E · ${
                    gpsAccuracy ? `GPS ${formatAccuracy(gpsAccuracy)}` : 'Click map to fine-tune pin'
                  }`}
                </span>
              </div>
            </div>

            {gpsNotice && (
              <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 leading-relaxed">
                {gpsNotice}
              </div>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setAdjustingPin((prev) => !prev)}
                className="text-xs sm:text-[13px] font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline transition-colors"
              >
                {adjustingPin ? t.doneAdjusting : t.adjustPin}
              </button>
              <button
                type="button"
                disabled={locatingGps}
                onClick={handleUseCurrentLocation}
                className="text-xs sm:text-[13px] font-semibold text-slate-600 hover:text-slate-900 hover:underline disabled:opacity-50 transition-colors cursor-pointer"
              >
                {locatingGps ? 'Detecting GPS...' : 'Use my GPS'}
              </button>
            </div>
          </section>

          {/* Similar Issue Alert Banner (live from GET /api/tickets/nearby) */}
          {nearbyMatch && duplicateAction !== 'new' && (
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
                    {`Similar issue reported ${nearbyMatch.distance_m} m away`}
                  </h3>
                  <p className="text-xs text-[#92400e] mt-1 leading-relaxed">
                    {`${nearbyMatch.title} (${nearbyMatch.code}), ${existingUpvotes} upvotes, status ${nearbyMatch.status}. Upvoting helps the crew prioritise it.`}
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
                    disabled={upvotingExisting}
                    onClick={handleUpvoteExisting}
                    className="px-4 py-2.5 rounded-xl bg-[#92400e] hover:bg-[#78350f] disabled:opacity-60 text-white font-semibold text-xs sm:text-[13px] shadow-2xs transition-colors"
                  >
                    {upvotingExisting ? 'Upvoting...' : t.upvoteExisting}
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

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700"
            >
              {submitError}
            </div>
          )}

          {/* Primary Submit Report CTA */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm sm:text-[15px] shadow-xs transition-colors"
          >
            {submitting ? 'Submitting report...' : t.submitReport}
          </button>
        </div>
      </div>

      {/* Live Camera Capture Modal */}
      <CameraCaptureModal
        open={cameraOpen}
        title="Take issue photo"
        onCapture={handleCameraCapture}
        onClose={() => setCameraOpen(false)}
        onFallbackFile={() => cameraInputRef.current?.click()}
      />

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
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3.5 ${submittedTicket.duplicate ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              {submittedTicket.duplicate ? 'Merged with existing report!' : 'Report submitted!'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {submittedTicket.duplicate
                ? 'An open report for this issue already exists within 20 m. Your report was merged as an upvote to raise its priority.'
                : 'We have routed your report to the responsible authority and will notify you when a crew is dispatched.'}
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
              {submittedTicket.priority && (
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Priority / Status</span>
                  <span className="font-semibold text-slate-800">
                    {`${submittedTicket.priority} · ${submittedTicket.status}`}
                  </span>
                </div>
              )}
              {submittedTicket.duplicate && (
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Upvotes</span>
                  <span className="font-semibold text-amber-700">{submittedTicket.upvotes}</span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 font-medium shrink-0">Location</span>
                <span className="font-semibold text-slate-800 text-right">{submittedTicket.location}</span>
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
