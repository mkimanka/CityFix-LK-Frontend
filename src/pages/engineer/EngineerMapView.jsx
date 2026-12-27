import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useAuth } from '../../context/AuthContext.jsx'
import { useSocketEvent } from '../../context/SocketContext.jsx'
import { DEPARTMENT_TASKS } from '../../data/engineerTasks.js'
import { fetchTickets } from '../../api/tickets.js'

// Priority colors and halos matching the mockup exactly
const PRIORITY_META = {
  Critical: {
    bg: '#dc2626',
    halo: 'rgba(220, 38, 38, 0.22)',
    badgeClass: 'bg-[#dc2626] text-white',
    pillClass: 'bg-red-100 text-red-700',
    label: 'Critical',
  },
  High: {
    bg: '#ea580c',
    halo: 'rgba(234, 88, 12, 0.24)',
    badgeClass: 'bg-[#ea580c] text-white',
    pillClass: 'bg-orange-100 text-orange-800',
    label: 'High',
  },
  Medium: {
    bg: '#d97706',
    halo: 'rgba(245, 158, 11, 0.25)',
    badgeClass: 'bg-[#d97706] text-white',
    pillClass: 'bg-amber-100 text-amber-800',
    label: 'Medium',
  },
  Low: {
    bg: '#2563eb',
    halo: 'rgba(37, 99, 235, 0.25)',
    badgeClass: 'bg-[#2563eb] text-white',
    pillClass: 'bg-blue-100 text-blue-700',
    label: 'Low',
  },
}

// Preset SVG coordinates for stylized map (viewBox="0 0 600 420")
// Matching the 4 positions in the mockup
const RDA_SVG_COORDS = [
  { svgX: 104, svgY: 142 }, // Pin 1: Pothole on Pannipitiya Rd (upper left)
  { svgX: 275, svgY: 195 }, // Pin 2: Road surface damage, Nawala Rd (center)
  { svgX: 392, svgY: 135 }, // Pin 3: Pothole cluster near Battaramulla (upper right)
  { svgX: 156, svgY: 230 }, // Pin 4: Cracked road edge, Sri Jayawardenepura Mw (lower left)
]

const GENERIC_SVG_COORDS = [
  { svgX: 104, svgY: 142 },
  { svgX: 275, svgY: 195 },
  { svgX: 392, svgY: 135 },
  { svgX: 156, svgY: 230 },
]

// Custom Leaflet DivIcon generator
function createLeafletPinIcon(index, severity, isSelected) {
  const meta = PRIORITY_META[severity] || PRIORITY_META.Medium
  const haloScale = isSelected ? 'scale(1.2)' : 'scale(1)'

  const html = `
    <div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
      <div style="position: absolute; width: 40px; height: 40px; border-radius: 50%; background: ${meta.halo}; transform: ${haloScale}; transition: transform 0.2s;"></div>
      <div style="position: relative; width: 24px; height: 24px; border-radius: 50%; background: ${meta.bg}; color: #ffffff; font-weight: bold; font-size: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 4px rgba(0,0,0,0.25);">
        ${index + 1}
      </div>
    </div>
  `
  return L.divIcon({
    className: 'custom-pin-marker',
    html,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  })
}

function MapFocusController({ selectedTask, userLocation }) {
  const map = useMap()
  useEffect(() => {
    if (selectedTask && userLocation) {
      map.fitBounds(
        [
          [userLocation.lat, userLocation.lng],
          [selectedTask.coords.lat, selectedTask.coords.lng],
        ],
        { padding: [44, 44], maxZoom: 15 }
      )
    } else if (selectedTask) {
      map.setView([selectedTask.coords.lat, selectedTask.coords.lng], 15)
    } else if (userLocation) {
      map.setView([userLocation.lat, userLocation.lng], 14)
    }
  }, [map, selectedTask, userLocation])
  return null
}

export default function EngineerMapView() {
  const { user } = useAuth()
  const deptId = user?.dept || 'RDA'

  const fallbackTasks = useMemo(
    () => DEPARTMENT_TASKS[deptId] || DEPARTMENT_TASKS.RDA,
    [deptId]
  )

  const [rawTasks, setRawTasks] = useState(fallbackTasks)
  const [isLive, setIsLive] = useState(false)

  const loadTasks = useCallback(async (silent = false) => {
    try {
      const rows = await fetchTickets()
      const mapped = (Array.isArray(rows) ? rows : [])
        .filter((r) => r.status !== 'Resolved' && r.status !== 'Rejected')
        .map((r) => ({
          id: r.code || `CF-${1000 + Number(r.id)}`,
          title: r.title,
          severity: r.priority || 'Medium',
          status: r.status || 'Assigned',
          location: r.address || r.ward || r.office || 'Assigned location',
          distance: r.ward || r.office || `${Number(r.lat).toFixed(3)}, ${Number(r.lng).toFixed(3)}`,
          coords: {
            lat: Number.isFinite(Number(r.lat)) ? Number(r.lat) : 6.892,
            lng: Number.isFinite(Number(r.lng)) ? Number(r.lng) : 79.905,
          },
        }))
      setRawTasks(mapped)
      setIsLive(true)
    } catch {
      if (!silent) {
        setRawTasks(fallbackTasks)
        setIsLive(false)
      }
    }
  }, [fallbackTasks])

  useEffect(() => {
    loadTasks(false)
  }, [loadTasks])

  useSocketEvent('ticket:assigned', () => loadTasks(true))
  useSocketEvent('ticket:updated', () => loadTasks(true))

  // Attach SVG coordinates to tasks
  const mappedTasks = useMemo(() => {
    const coordsList = deptId === 'RDA' ? RDA_SVG_COORDS : GENERIC_SVG_COORDS
    return rawTasks.map((t, idx) => ({
      ...t,
      pinNumber: idx + 1,
      svgX: coordsList[idx]?.svgX || 120 + ((idx * 95) % 380),
      svgY: coordsList[idx]?.svgY || 140 + ((idx * 65) % 180),
    }))
  }, [rawTasks, deptId])

  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [hoveredTaskId, setHoveredTaskId] = useState(null)
  const [mapMode, setMapMode] = useState('leaflet') // 'stylized' | 'leaflet'
  const [myLocation, setMyLocation] = useState(null)
  const [gpsStatus, setGpsStatus] = useState('idle') // 'idle' | 'locating' | 'ready' | 'error'

  const selectedTask = mappedTasks.find((t) => t.id === selectedTaskId) || null
  const activeTask = mappedTasks.find(
    (t) => t.id === (hoveredTaskId || selectedTaskId)
  )

  const handleFindMyGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error')
      return
    }
    setGpsStatus('locating')
    setMapMode('leaflet')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGpsStatus('ready')
      },
      () => setGpsStatus('error'),
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const getDirectionsHref = (task) =>
    myLocation
      ? `https://www.google.com/maps/dir/?api=1&origin=${myLocation.lat},${myLocation.lng}&destination=${task.coords.lat},${task.coords.lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${task.coords.lat},${task.coords.lng}&travelmode=driving`

  // Map center for Leaflet (centered around Colombo/Kotte)
  const leafletCenter = [6.892, 79.905]

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Page Header */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Map view
          </h1>
          {isLive && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live ({mappedTasks.length})
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base text-slate-500 mt-1">
          Your assigned tasks near you. Pin colours show priority: red is critical, amber is medium, blue is low.
        </p>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Map Container */}
        <div className="lg:col-span-7 xl:col-span-8">
          <div className="relative isolate z-0 w-full rounded-2xl overflow-hidden border border-slate-200/90 bg-[#edf3f0] shadow-2xs">
            {/* Live GPS Location Button */}
            <div className="absolute top-3.5 left-12 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={handleFindMyGps}
                className="px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-slate-200 shadow-2xs text-xs font-semibold text-slate-800 flex items-center gap-1.5"
              >
                <span className={`w-2 h-2 rounded-full ${myLocation ? 'bg-blue-600' : 'bg-slate-400'}`} />
                {gpsStatus === 'locating'
                  ? 'Locating GPS...'
                  : myLocation
                  ? 'GPS Active'
                  : 'My GPS location'}
              </button>
              {gpsStatus === 'error' && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                  GPS unavailable
                </span>
              )}
            </div>

            {/* View Mode Toggle (Stylized Mockup vs Live Leaflet) */}
            <div className="absolute top-3.5 right-3.5 z-20 flex items-center bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-slate-200 shadow-2xs text-xs font-medium">
              <button
                type="button"
                onClick={() => setMapMode('stylized')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  mapMode === 'stylized'
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Stylized map
              </button>
              <button
                type="button"
                onClick={() => setMapMode('leaflet')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  mapMode === 'leaflet'
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live map (Leaflet)
              </button>
            </div>

            {mapMode === 'stylized' ? (
              /* Stylized SVG Map matching mockup 1:1 */
              <div className="relative w-full h-[400px] sm:h-[480px] lg:h-[530px] select-none">
                <svg
                  viewBox="0 0 600 420"
                  className="w-full h-full object-cover"
                  preserveAspectRatio="xMidYMid slice"
                  role="img"
                  aria-label="Map view of assigned tasks"
                >
                  {/* Land Background */}
                  <rect width="600" height="420" fill="#edf3f0" />

                  {/* Clean White Street Network */}
                  <g stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round">
                    {/* Upper Arterial Road (slight tilt from left to right) */}
                    <path d="M 0,142 L 600,128" strokeWidth="14" fill="none" />

                    {/* Lower Arterial Road */}
                    <path d="M 0,224 L 600,236" strokeWidth="14" fill="none" />

                    {/* Left Vertical Artery (crossing near Pin 1 and Pin 4) */}
                    <path d="M 142,0 L 170,420" strokeWidth="14" fill="none" />

                    {/* Center-Left Vertical Street (near Pin 2) */}
                    <path d="M 268,0 L 284,420" strokeWidth="14" fill="none" />

                    {/* Center-Right Vertical Artery (crossing at Pin 3) */}
                    <path d="M 400,0 L 380,420" strokeWidth="14" fill="none" />

                    {/* Far-Right Vertical Artery */}
                    <path d="M 530,0 L 520,420" strokeWidth="14" fill="none" />
                  </g>

                  {/* Numbered Map Pins */}
                  {mappedTasks.map((task, idx) => {
                    const isSelected = selectedTaskId === task.id
                    const isHovered = hoveredTaskId === task.id
                    const meta = PRIORITY_META[task.severity] || PRIORITY_META.Medium

                    const haloRadius = isSelected ? 27 : isHovered ? 25 : 20
                    const pinRadius = isSelected ? 13.5 : 12

                    return (
                      <g
                        key={task.id}
                        className="cursor-pointer transition-all duration-200"
                        onMouseEnter={() => setHoveredTaskId(task.id)}
                        onMouseLeave={() => setHoveredTaskId(null)}
                        onClick={() => setSelectedTaskId(task.id)}
                      >
                        {/* Translucent Halo */}
                        <circle
                          cx={task.svgX}
                          cy={task.svgY}
                          r={haloRadius}
                          fill={meta.halo}
                          className="transition-all duration-200"
                        />

                        {/* Solid Inner Disc */}
                        <circle
                          cx={task.svgX}
                          cy={task.svgY}
                          r={pinRadius}
                          fill={meta.bg}
                          className="transition-all duration-200"
                        />

                        {/* White Pin Number */}
                        <text
                          x={task.svgX}
                          y={task.svgY}
                          fill="#ffffff"
                          fontSize="12"
                          fontWeight="bold"
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="select-none pointer-events-none"
                        >
                          {task.pinNumber}
                        </text>
                      </g>
                    )
                  })}
                </svg>

                {/* Floating Tooltip Card over active pin */}
                {activeTask && (
                  <div
                    className="absolute z-20 pointer-events-auto transform -translate-x-1/2 -translate-y-full mb-3"
                    style={{
                      left: `${(activeTask.svgX / 600) * 100}%`,
                      top: `${(activeTask.svgY / 420) * 100}%`,
                    }}
                  >
                    <div className="bg-white rounded-xl shadow-xl border border-slate-200 p-3 w-56 text-left animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] text-white shrink-0 ${
                            PRIORITY_META[activeTask.severity]?.badgeClass
                          }`}
                        >
                          {activeTask.pinNumber}
                        </span>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {activeTask.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mb-2 flex items-center justify-between">
                        <span>{activeTask.distance}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            PRIORITY_META[activeTask.severity]?.pillClass
                          }`}
                        >
                          {activeTask.severity}
                        </span>
                      </div>
                      <Link
                        to={`/engineer/tasks/${activeTask.id}`}
                        className="block text-center w-full py-1 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        View task details →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Live Leaflet Map Option */
              <div className="w-full h-[400px] sm:h-[480px] lg:h-[530px]">
                <MapContainer
                  center={leafletCenter}
                  zoom={13}
                  className="w-full h-full"
                  scrollWheelZoom={false}
                >
                  <MapFocusController selectedTask={selectedTask} userLocation={myLocation} />
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {myLocation && (
                    <>
                      {selectedTask && (
                        <Polyline
                          positions={[
                            [myLocation.lat, myLocation.lng],
                            [selectedTask.coords.lat, selectedTask.coords.lng],
                          ]}
                          pathOptions={{ color: '#0f766e', weight: 3.5, dashArray: '6 6' }}
                        />
                      )}
                      <CircleMarker
                        center={[myLocation.lat, myLocation.lng]}
                        radius={14}
                        pathOptions={{ stroke: false, fillColor: '#2563eb', fillOpacity: 0.22 }}
                      />
                      <CircleMarker
                        center={[myLocation.lat, myLocation.lng]}
                        radius={7}
                        pathOptions={{ color: '#ffffff', weight: 2.5, fillColor: '#2563eb', fillOpacity: 1 }}
                      />
                    </>
                  )}
                  {mappedTasks.map((task, idx) => {
                    const isSelected = selectedTaskId === task.id
                    const icon = createLeafletPinIcon(idx, task.severity, isSelected)
                    return (
                      <Marker
                        key={task.id}
                        position={[task.coords.lat, task.coords.lng]}
                        icon={icon}
                        eventHandlers={{
                          click: () => setSelectedTaskId(task.id),
                          mouseover: () => setHoveredTaskId(task.id),
                          mouseout: () => setHoveredTaskId(null),
                        }}
                      >
                        <Popup>
                          <div className="p-1 min-w-[160px]">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs mb-1">
                              <span
                                className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] text-white ${
                                  PRIORITY_META[task.severity]?.badgeClass
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <span>{task.title}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mb-2">
                              {task.location} · {task.distance}
                            </p>
                            <div className="flex items-center gap-3">
                              <Link
                                to={`/engineer/tasks/${task.id}`}
                                className="inline-block text-xs font-semibold text-[#0f766e] hover:underline"
                              >
                                Details →
                              </Link>
                              <a
                                href={getDirectionsHref(task)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block text-xs font-semibold text-blue-600 hover:underline"
                              >
                                Navigate ↗
                              </a>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  })}
                </MapContainer>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: "Tasks on the map" Card matching mockup */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4 sm:mb-5">
              Tasks on the map
            </h2>

            <div className="space-y-2 sm:space-y-3">
              {mappedTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No open tasks assigned to you right now.
                </div>
              ) : (
              mappedTasks.map((task, idx) => {
                const meta = PRIORITY_META[task.severity] || PRIORITY_META.Medium
                const isSelected = selectedTaskId === task.id
                const isHovered = hoveredTaskId === task.id

                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTaskId(task.id)}
                    onMouseEnter={() => setHoveredTaskId(task.id)}
                    onMouseLeave={() => setHoveredTaskId(null)}
                    className={`p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3.5 border ${
                      isSelected
                        ? 'bg-teal-50/60 border-teal-200/80 shadow-2xs'
                        : isHovered
                        ? 'bg-slate-50/90 border-slate-200'
                        : 'bg-white border-transparent hover:bg-slate-50/60'
                    }`}
                  >
                    {/* Number Badge with exact priority color */}
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm text-white shrink-0 shadow-2xs ${meta.badgeClass}`}
                    >
                      {task.pinNumber}
                    </div>

                    {/* Task Title & Distance */}
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/engineer/tasks/${task.id}`}
                        className="font-semibold text-slate-900 text-sm hover:text-[#0f766e] transition-colors leading-snug block truncate"
                        title={task.title}
                      >
                        {task.title}
                      </Link>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span>{task.distance}</span>
                        <span>·</span>
                        <a
                          href={getDirectionsHref(task)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-[#0f766e] hover:underline"
                        >
                          Directions ↗
                        </a>
                      </div>
                    </div>

                    {/* Arrow / Open link */}
                    <Link
                      to={`/engineer/tasks/${task.id}`}
                      className="text-slate-400 hover:text-[#0f766e] p-1 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
                      title="View details"
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </Link>
                  </div>
                )
              })
              )}
            </div>

            {/* Quick Helper Footer */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" />
                  Critical
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
                  Medium
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
                  Low
                </span>
              </div>
              <Link
                to="/engineer/tasks"
                className="font-semibold text-[#0f766e] hover:underline"
              >
                List view →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
