import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function FitRouteBounds({ dest, origin }) {
  const map = useMap()
  useEffect(() => {
    if (!dest) return
    if (origin) {
      map.fitBounds(
        [
          [origin.lat, origin.lng],
          [dest.lat, dest.lng],
        ],
        { padding: [36, 36], maxZoom: 16 }
      )
    } else {
      map.setView([dest.lat, dest.lng], 16)
    }
  }, [map, dest, origin])
  return null
}

/**
 * Interactive navigation modal for Field Engineers:
 * shows an embedded Leaflet map, live GPS tracking ("My location"),
 * straight-line distance/route preview, copyable coordinates,
 * and one-tap turn-by-turn Google Maps directions.
 */
export default function NavigateModal({ task, onClose }) {
  const [myLocation, setMyLocation] = useState(null)
  const [gpsStatus, setGpsStatus] = useState('idle') // 'idle' | 'locating' | 'ready' | 'error'
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setMyLocation(null)
    setGpsStatus('idle')
    setCopied(false)
  }, [task?.id])

  if (!task) return null

  const { lat, lng } = task.coords
  const pinColor =
    task.severity === 'Critical'
      ? '#dc2626'
      : task.severity === 'Medium'
      ? '#d97706'
      : '#2563eb'

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error')
      return
    }
    setGpsStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        })
        setGpsStatus('ready')
      },
      () => {
        setGpsStatus('error')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handleCopyCoords = async () => {
    const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard fallback ignored if blocked
    }
  }

  const liveDistanceKm = myLocation
    ? haversineKm(myLocation.lat, myLocation.lng, lat, lng)
    : null

  const googleDirectionsUrl = myLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${myLocation.lat},${myLocation.lng}&destination=${lat},${lng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-400">
              {task.id} ·{' '}
              {liveDistanceKm !== null
                ? `${liveDistanceKm < 1 ? `${Math.round(liveDistanceKm * 1000)} m` : `${liveDistanceKm.toFixed(1)} km`} from your GPS`
                : task.distance}
            </div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug mt-0.5">
              {task.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Interactive Route Map */}
        <div className="mt-4 relative isolate z-0 w-full h-[220px] sm:h-[240px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <MapContainer
            center={[lat, lng]}
            zoom={16}
            minZoom={10}
            maxZoom={18}
            scrollWheelZoom={false}
            style={{ height: '100%', width: '100%' }}
          >
            <FitRouteBounds dest={{ lat, lng }} origin={myLocation} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {myLocation && (
              <>
                <Polyline
                  positions={[
                    [myLocation.lat, myLocation.lng],
                    [lat, lng],
                  ]}
                  pathOptions={{
                    color: '#0f766e',
                    weight: 3.5,
                    dashArray: '6 6',
                  }}
                />
                <CircleMarker
                  center={[myLocation.lat, myLocation.lng]}
                  radius={14}
                  pathOptions={{ stroke: false, fillColor: '#2563eb', fillOpacity: 0.22 }}
                />
                <CircleMarker
                  center={[myLocation.lat, myLocation.lng]}
                  radius={7}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2.5,
                    fillColor: '#2563eb',
                    fillOpacity: 1,
                  }}
                />
              </>
            )}
            <CircleMarker
              center={[lat, lng]}
              radius={18}
              pathOptions={{ stroke: false, fillColor: pinColor, fillOpacity: 0.24 }}
            />
            <CircleMarker
              center={[lat, lng]}
              radius={8}
              pathOptions={{
                color: '#ffffff',
                weight: 2.5,
                fillColor: pinColor,
                fillOpacity: 1,
              }}
            />
          </MapContainer>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="absolute bottom-2.5 right-2.5 z-[500] px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-sm text-[11px] font-semibold text-slate-800 flex items-center gap-1.5"
          >
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            {gpsStatus === 'locating'
              ? 'Finding GPS...'
              : myLocation
              ? 'Update my GPS'
              : 'Show my GPS route'}
          </button>
        </div>

        {gpsStatus === 'error' && (
          <p className="text-[11px] text-amber-700 mt-1.5">
            GPS permission was denied or unavailable. Google Maps will use your current location automatically.
          </p>
        )}

        {/* Site Metadata */}
        <div className="mt-3.5 bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-xs space-y-2">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500 font-medium">Location</span>
            <span className="font-semibold text-slate-800 text-right">{task.location}</span>
          </div>
          <div className="flex justify-between items-center gap-3">
            <span className="text-slate-500 font-medium">Coordinates</span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 tabular-nums">
                {lat.toFixed(4)} N, {lng.toFixed(4)} E
              </span>
              <button
                type="button"
                onClick={handleCopyCoords}
                className="text-[11px] font-semibold text-[#0f766e] hover:underline"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
          {task.materials && (
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 font-medium">Recommended gear</span>
              <span className="font-semibold text-slate-800 text-right">{task.materials}</span>
            </div>
          )}
        </div>

        {task.notes && (
          <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">{task.notes}</p>
        )}

        <div className="flex gap-2.5 mt-4">
          <a
            href={googleDirectionsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            Start Google Maps directions ↗
          </a>
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
