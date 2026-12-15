import { Fragment, useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, Polygon, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

// Approximate Western Province boundary (Colombo, Gampaha, Kalutara districts)
const WESTERN_PROVINCE_POLYGON = [
  [7.295, 79.840],
  [7.290, 79.970],
  [7.260, 80.130],
  [7.190, 80.185],
  [7.105, 80.175],
  [7.015, 80.195],
  [6.955, 80.220],
  [6.915, 80.225],
  [6.820, 80.175],
  [6.745, 80.175],
  [6.660, 80.205],
  [6.575, 80.175],
  [6.505, 80.135],
  [6.435, 80.030],
  [6.425, 79.995],
  [6.475, 79.980],
  [6.585, 79.955],
  [6.715, 79.900],
  [6.785, 79.882],
  [6.860, 79.860],
  [6.935, 79.842],
  [6.985, 79.865],
  [7.095, 79.848],
  [7.210, 79.832],
]

// Project lat/lng into the 520x420 SVG canvas so Province view renders ONLY Western Province large
function toSvgCoords(lat, lng) {
  const x = Math.round(115 + ((lng - 79.83) / 0.4) * 290)
  const y = Math.round(24 + ((7.3 - lat) / 0.87) * 372)
  return { x, y }
}

function toSvgPoint(lat, lng) {
  const { x, y } = toSvgCoords(lat, lng)
  return `${x},${y}`
}

const WEIGHT_META = {
  4: { label: 'Critical', color: '#ef4444', fillColor: 'rgba(239, 68, 68, 0.45)', radius: 26 },
  3: { label: 'High', color: '#f97316', fillColor: 'rgba(249, 115, 22, 0.42)', radius: 22 },
  2: { label: 'Medium', color: '#f59e0b', fillColor: 'rgba(245, 158, 11, 0.40)', radius: 18 },
  1: { label: 'Low', color: '#10b981', fillColor: 'rgba(16, 185, 129, 0.38)', radius: 14 },
}

const getWeightMeta = (w) => WEIGHT_META[w] || WEIGHT_META[2]

const WESTERN_PROVINCE_SVG_POINTS = WESTERN_PROVINCE_POLYGON.map(([lat, lng]) =>
  toSvgPoint(lat, lng)
).join(' ')

const REGION_VIEWS = [
  {
    id: 'all',
    label: 'Western Province',
    bounds: [
      [6.48, 79.82],
      [7.27, 80.20],
    ],
  },
  {
    id: 'Colombo',
    label: 'Colombo',
    bounds: [
      [6.75, 79.83],
      [6.97, 80.05],
    ],
  },
  {
    id: 'Gampaha',
    label: 'Gampaha',
    bounds: [
      [6.96, 79.82],
      [7.25, 80.08],
    ],
  },
  {
    id: 'Kalutara',
    label: 'Kalutara',
    bounds: [
      [6.52, 79.87],
      [6.75, 80.08],
    ],
  },
]

const MAX_PAN_BOUNDS = [
  [6.35, 79.72],
  [7.38, 80.30],
]

const DIRECTION_OFFSETS = {
  left: [-12, 0],
  right: [12, 0],
  top: [0, -12],
  bottom: [0, 12],
}

function MapViewportController({ bounds, trigger, visible }) {
  const map = useMap()

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => {
      map.invalidateSize()
      map.fitBounds(bounds, { padding: [14, 14] })
    }, 30)
    return () => clearTimeout(timer)
  }, [map, bounds, trigger, visible])

  return null
}

export default function CityHeatmap({
  hotspots,
  livePoints = null,
  activeCategory,
  onSelectArea,
  selectedArea,
}) {
  const [mapMode, setMapMode] = useState('leaflet') // 'leaflet' | 'stylized'
  const [activeRegion, setActiveRegion] = useState('all')
  const [fitTrigger, setFitTrigger] = useState(0)
  const [hoveredHotspot, setHoveredHotspot] = useState(null)
  const [hoveredPoint, setHoveredPoint] = useState(null)

  const hasLive = Array.isArray(livePoints)
  const currentRegionObj = REGION_VIEWS.find((r) => r.id === activeRegion) || REGION_VIEWS[0]

  const svgHotspots =
    activeRegion === 'all'
      ? hotspots
      : hotspots.filter((spot) => spot.district === activeRegion)

  const shouldShowLabel = (spot) => {
    if (!spot.label) return false
    if (activeRegion === 'all') return Boolean(spot.major)
    return spot.district === activeRegion
  }

  const selectRegion = (regionId) => {
    setActiveRegion(regionId)
    setFitTrigger((n) => n + 1)
  }

  return (
    <div className="relative isolate z-0 w-full" data-region={activeRegion}>
      {/* Top-left District / Province Zoom Pills */}
      <div className="absolute top-2.5 left-12 z-[1000] flex flex-wrap items-center gap-1 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-slate-200 shadow-2xs text-[11px]">
        {REGION_VIEWS.map((region) => (
          <button
            key={region.id}
            type="button"
            onClick={() => selectRegion(region.id)}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              activeRegion === region.id
                ? 'bg-[#0f766e] text-white font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <span>{region.label}</span>
          </button>
        ))}
      </div>

      {/* Top-right Map Mode Switcher */}
      <div className="absolute top-2.5 right-2.5 z-[1000] flex items-center bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-slate-200 shadow-2xs text-[11px]">
        <button
          type="button"
          onClick={() => setMapMode('leaflet')}
          className={`px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
            mapMode === 'leaflet'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <span>Live map</span>
        </button>
        <button
          type="button"
          onClick={() => setMapMode('stylized')}
          className={`px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
            mapMode === 'stylized'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <span>Province view</span>
        </button>
      </div>

      {/* Isolated Western Province Map (SVG) - kept mounted to stay safe with Google Translate */}
      <div
        className={`w-full relative h-[380px] sm:h-[430px] lg:h-[470px] rounded-xl overflow-hidden bg-[#f8fafc] select-none border border-slate-200/80 ${
          mapMode === 'stylized' ? 'block' : 'hidden'
        }`}
      >
        <svg
          viewBox="0 0 520 420"
          className="w-full h-full object-contain notranslate"
          translate="no"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Western Province Landmass Only */}
          <polygon
            points={WESTERN_PROVINCE_SVG_POINTS}
            fill="#ecfdf5"
            stroke="#0f766e"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Main Western Province Road Corridors */}
          <g stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="119" y1="63" x2="160" y2="157" />
            <line x1="160" y1="157" x2="132" y2="189" />
            <line x1="132" y1="189" x2="152" y2="249" />
            <line x1="152" y1="249" x2="168" y2="275" />
            <line x1="168" y1="275" x2="210" y2="330" />
            <line x1="132" y1="189" x2="170" y2="199" />
            <line x1="170" y1="199" x2="227" y2="181" />
            <line x1="119" y1="63" x2="234" y2="113" />
            <line x1="234" y1="113" x2="227" y2="181" />
            <line x1="227" y1="181" x2="240" y2="219" />
            <line x1="170" y1="199" x2="240" y2="219" />
          </g>

          {/* Hotspot Circles + Center Dots */}
          {!hasLive && svgHotspots.map((spot) => {
            const isHovered = hoveredHotspot?.id === spot.id
            const isSelected = selectedArea?.id === spot.id

            return (
              <g
                key={spot.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredHotspot(spot)}
                onMouseLeave={() => setHoveredHotspot(null)}
                onClick={() => onSelectArea?.(spot)}
              >
                <circle
                  cx={spot.svgX}
                  cy={spot.svgY}
                  r={isSelected ? spot.svgRadius + 4 : isHovered ? spot.svgRadius + 2 : spot.svgRadius}
                  fill={spot.fillColor}
                  className="transition-all duration-200"
                />
                <circle
                  cx={spot.svgX}
                  cy={spot.svgY}
                  r={4.5}
                  fill={spot.color}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            )
          })}

          {/* Live Heatmap Points on SVG */}
          {hasLive && livePoints.map((pt, idx) => {
            const { x, y } = toSvgCoords(pt.lat, pt.lng)
            const meta = getWeightMeta(pt.weight)
            const isHovered = hoveredPoint?.idx === idx
            return (
              <g
                key={`svg-pt-${idx}-${pt.lat}-${pt.lng}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoint({ ...pt, idx, meta })}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? meta.radius + 4 : meta.radius}
                  fill={meta.fillColor}
                  className="transition-all duration-200"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={5}
                  fill={meta.color}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            )
          })}

          {/* Clear Non-Overlapping Labels */}
          <g className="pointer-events-none select-none">
            {svgHotspots
              .filter((spot) => shouldShowLabel(spot))
              .map((spot) => {
                const dir = spot.labelDir || 'right'
                const dx = dir === 'left' ? -10 : dir === 'right' ? 10 : 0
                const dy = dir === 'bottom' ? 17 : dir === 'top' ? -12 : 4
                const anchor = dir === 'left' ? 'end' : dir === 'right' ? 'start' : 'middle'

                return (
                  <text
                    key={`lbl-${spot.id}`}
                    x={spot.svgX + dx}
                    y={spot.svgY + dy}
                    textAnchor={anchor}
                    fill="#0f172a"
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="Inter, sans-serif"
                  >
                    {`${spot.label} (${spot.openIssues})`}
                  </text>
                )
              })}
          </g>
        </svg>
      </div>

      {/* Live Leaflet Map - kept mounted to stay safe with Google Translate */}
      <div
        className={`relative w-full h-[380px] sm:h-[430px] lg:h-[470px] rounded-xl overflow-hidden border border-slate-200/80 ${
          mapMode === 'leaflet' ? 'block' : 'hidden'
        }`}
      >
        <MapContainer
          center={[6.88, 79.95]}
          zoom={10.5}
          zoomSnap={0.1}
          minZoom={9.5}
          maxZoom={15}
          maxBounds={MAX_PAN_BOUNDS}
          maxBoundsViscosity={1.0}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <MapViewportController
            bounds={currentRegionObj.bounds}
            trigger={fitTrigger}
            visible={mapMode === 'leaflet'}
          />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Crisp Western Province Border */}
          <Polygon
            positions={WESTERN_PROVINCE_POLYGON}
            pathOptions={{
              color: '#0f766e',
              weight: 2.5,
              dashArray: '6 4',
              fill: false,
              interactive: false,
            }}
          />

          {!hasLive && hotspots.map((spot) => {
            const isSelected = selectedArea?.id === spot.id
            const isHovered = hoveredHotspot?.id === spot.id
            const dir = spot.labelDir || 'top'
            const offset = DIRECTION_OFFSETS[dir] || [0, -10]
            const heatRadius = (spot.svgRadius || 22) * 1.15

            return (
              <Fragment key={spot.id}>
                <CircleMarker
                  center={[spot.lat, spot.lng]}
                  radius={isSelected || isHovered ? heatRadius + 4 : heatRadius}
                  pathOptions={{
                    color: spot.color,
                    fillColor: spot.color,
                    fillOpacity: isSelected || isHovered ? 0.52 : 0.4,
                    weight: isSelected || isHovered ? 2 : 0,
                    opacity: 0.85,
                  }}
                  eventHandlers={{
                    mouseover: () => setHoveredHotspot(spot),
                    mouseout: () => setHoveredHotspot(null),
                    click: () => onSelectArea?.(spot),
                  }}
                >
                  {spot.label && (
                    <Tooltip
                      permanent
                      direction={dir}
                      offset={offset}
                      className={`cityfix-map-label notranslate ${
                        spot.major ? 'cityfix-label-major' : 'cityfix-label-minor'
                      } cityfix-district-${spot.district}`}
                    >
                      <span>{`${spot.label} · ${spot.openIssues}`}</span>
                    </Tooltip>
                  )}
                  <Popup>
                    <div className="text-sm p-1 notranslate" translate="no">
                      <strong className="text-base text-slate-900">
                        <span>{spot.name}</span>
                      </strong>
                      <div className="text-[11px] font-medium text-slate-400 mb-1">
                        <span>{`${spot.district} District · Western Province`}</span>
                      </div>
                      <div className="mt-1 text-slate-600">
                        <div>
                          <span>Open issues: </span>
                          <span className="font-semibold text-red-600">
                            <span>{spot.openIssues}</span>
                          </span>
                        </div>
                        <div>
                          <span>Resolved issues: </span>
                          <span className="font-semibold text-emerald-600">
                            <span>{spot.resolvedIssues}</span>
                          </span>
                        </div>
                        <div>
                          <span>Avg turnaround: </span>
                          <span className="font-semibold">
                            <span>{spot.avgResolution}</span>
                          </span>
                        </div>
                        <div>
                          <span>{`Primary: ${spot.primaryIssue}`}</span>
                        </div>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>

                <CircleMarker
                  center={[spot.lat, spot.lng]}
                  radius={4.5}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2,
                    fillColor: spot.color,
                    fillOpacity: 1,
                    interactive: false,
                  }}
                />
              </Fragment>
            )
          })}

          {hasLive && livePoints.map((pt, idx) => {
            const meta = getWeightMeta(pt.weight)
            const isHovered = hoveredPoint?.idx === idx
            return (
              <Fragment key={`live-pt-${idx}-${pt.lat}-${pt.lng}`}>
                <CircleMarker
                  center={[pt.lat, pt.lng]}
                  radius={isHovered ? meta.radius + 5 : meta.radius}
                  pathOptions={{
                    color: meta.color,
                    fillColor: meta.color,
                    fillOpacity: isHovered ? 0.58 : 0.42,
                    weight: isHovered ? 2 : 0,
                    opacity: 0.9,
                  }}
                  eventHandlers={{
                    mouseover: () => setHoveredPoint({ ...pt, idx, meta }),
                    mouseout: () => setHoveredPoint(null),
                  }}
                >
                  <Popup>
                    <div className="text-sm p-1 notranslate" translate="no">
                      <strong className="text-base text-slate-900">
                        <span>{pt.category}</span>
                      </strong>
                      <div className="text-[11px] font-semibold mt-0.5" style={{ color: meta.color }}>
                        <span>{`${meta.label} priority (weight ${pt.weight})`}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 tabular-nums">
                        <span>{`${Number(pt.lat).toFixed(4)}, ${Number(pt.lng).toFixed(4)}`}</span>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>

                <CircleMarker
                  center={[pt.lat, pt.lng]}
                  radius={5}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2,
                    fillColor: meta.color,
                    fillOpacity: 1,
                    interactive: false,
                  }}
                />
              </Fragment>
            )
          })}
        </MapContainer>

        {hasLive && livePoints.length === 0 && (
          <div className="absolute inset-x-0 bottom-3 z-[1000] flex justify-center pointer-events-none">
            <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-sm">
              No open issues on map for this category right now.
            </div>
          </div>
        )}
      </div>

      {/* Floating Issue Summary Card on Hover (always mounted, notranslate-safe) */}
      <div
        className={`absolute bottom-3 left-3 z-[1000] pointer-events-none bg-slate-900/95 text-white text-xs rounded-xl py-2.5 px-3.5 shadow-xl backdrop-blur-md border border-slate-700/80 max-w-xs transition-opacity duration-150 notranslate ${
          hoveredHotspot || hoveredPoint ? 'opacity-100' : 'opacity-0'
        }`}
        translate="no"
      >
        {hoveredPoint ? (
          <>
            <div className="font-bold text-sm text-white flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                style={{ backgroundColor: hoveredPoint.meta?.color || '#0f766e' }}
              />
              <span>{hoveredPoint.category}</span>
            </div>
            <div className="text-slate-300 mt-1 flex items-center gap-2">
              <span className="font-semibold text-white">{`${hoveredPoint.meta?.label} priority`}</span>
              <span>•</span>
              <span className="tabular-nums">{`${Number(hoveredPoint.lat).toFixed(4)}, ${Number(hoveredPoint.lng).toFixed(4)}`}</span>
            </div>
          </>
        ) : (
          <>
            <div className="font-bold text-sm text-white flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                style={{ backgroundColor: hoveredHotspot?.color || '#0f766e' }}
              />
              <span>{hoveredHotspot?.name || ''}</span>
            </div>
            <div className="text-slate-300 mt-1 flex items-center gap-2">
              <span>
                <strong className="text-white">
                  <span>{hoveredHotspot?.openIssues ?? 0}</span>
                </strong>
                <span> open</span>
              </span>
              <span>•</span>
              <span>
                <strong className="text-emerald-400">
                  <span>{hoveredHotspot?.resolvedIssues ?? 0}</span>
                </strong>
                <span> resolved</span>
              </span>
              <span>•</span>
              <span>{hoveredHotspot?.avgResolution || ''}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              <span>{`Primary: ${hoveredHotspot?.primaryIssue || ''}`}</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
