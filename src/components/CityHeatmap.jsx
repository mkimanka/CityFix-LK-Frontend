import { useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

export default function CityHeatmap({ hotspots, activeCategory, onSelectArea, selectedArea }) {
  const [mapMode, setMapMode] = useState('stylized') // 'stylized' | 'leaflet'
  const [hoveredHotspot, setHoveredHotspot] = useState(null)

  // Colombo center coordinates
  const colomboCenter = [6.910, 79.885]

  return (
    <div className="relative w-full">
      {/* Map Mode Switcher (Stylized Heatmap / Interactive Leaflet) */}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-slate-200 shadow-2xs text-[11px]">
        <button
          type="button"
          onClick={() => setMapMode('stylized')}
          className={`px-2.5 py-0.5 rounded-md transition-colors ${mapMode === 'stylized'
            ? 'bg-slate-900 text-white font-semibold shadow-xs'
            : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
        >
          Heatmap view
        </button>
        <button
          type="button"
          onClick={() => setMapMode('leaflet')}
          className={`px-2.5 py-0.5 rounded-md transition-colors ${mapMode === 'leaflet'
            ? 'bg-slate-900 text-white font-semibold shadow-xs'
            : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
        >
          Live map (Leaflet)
        </button>
      </div>

      {mapMode === 'stylized' ? (
        /* Stylized SVG Map matching the mockup design 1:1 */
        <div className="w-full relative h-[280px] sm:h-[300px] lg:h-[330px] rounded-xl overflow-hidden bg-[#f1f5f9] select-none border border-slate-200/80">
          <svg
            viewBox="0 0 520 330"
            className="w-full h-full object-cover"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Ocean (Western Coast of Colombo on the left) */}
            <path
              d="M 0,0 L 105,0 Q 90,110 110,195 Q 95,275 85,330 L 0,330 Z"
              fill="#e0f2fe"
            />

            {/* Arterial White Roads */}
            <g stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round">
              {/* Slanted coastal road across red cluster */}
              <path d="M 135,0 L 115,330" strokeWidth="7" fill="none" />
              {/* Middle road between red and amber */}
              <path d="M 245,0 L 290,330" strokeWidth="6" fill="none" />
              {/* Road between amber and green */}
              <path d="M 345,0 L 390,330" strokeWidth="6" fill="none" />

              {/* Horizontal artery across the city */}
              <path d="M 95,170 L 520,160" strokeWidth="7" fill="none" />

              {/* Diagonal road link at bottom */}
              <path d="M 105,225 L 290,330" strokeWidth="6" fill="none" />
            </g>

            {/* Translucent Overlapping Heatmap Circles (Border-less so they blend naturally) */}
            {hotspots.map((spot) => {
              const isHovered = hoveredHotspot?.id === spot.id
              const isSelected = selectedArea?.id === spot.id

              return (
                <circle
                  key={spot.id}
                  cx={spot.svgX}
                  cy={spot.svgY}
                  r={isSelected ? spot.svgRadius + 4 : isHovered ? spot.svgRadius + 2 : spot.svgRadius}
                  fill={spot.fillColor}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredHotspot(spot)}
                  onMouseLeave={() => setHoveredHotspot(null)}
                  onClick={() => onSelectArea?.(spot)}
                />
              )
            })}

            {/* Clean Labels Layer placed on top matching mockup */}
            <g className="pointer-events-none select-none">
              {hotspots
                .filter((spot) => spot.label)
                .map((spot) => (
                  <text
                    key={`lbl-${spot.id}`}
                    x={spot.svgX}
                    y={spot.svgY + 3.5}
                    textAnchor="middle"
                    fill="#1e293b"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="Inter, sans-serif"
                  >
                    {spot.label}
                  </text>
                ))}
            </g>
          </svg>

          {/* Floating Tooltip Card on Hover */}
          {hoveredHotspot && (
            <div
              className="absolute z-20 pointer-events-none bg-slate-900/95 text-white text-xs rounded-xl py-2 px-3 shadow-xl backdrop-blur-md transition-all duration-150 border border-slate-700/80"
              style={{
                left: `${Math.min(Math.max((hoveredHotspot.svgX / 520) * 100, 16), 84)}%`,
                top: `${Math.max((hoveredHotspot.svgY / 330) * 100 - 20, 8)}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="font-bold text-sm text-white flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: hoveredHotspot.color }}
                />
                {hoveredHotspot.name}
              </div>
              <div className="text-slate-300 mt-1 flex items-center gap-2.5">
                <span>
                  <strong className="text-white">{hoveredHotspot.openIssues}</strong> open
                </span>
                <span>•</span>
                <span>
                  <strong className="text-emerald-400">{hoveredHotspot.resolvedIssues}</strong> resolved
                </span>
                <span>•</span>
                <span>{hoveredHotspot.avgResolution}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Primary: <span className="text-slate-200">{hoveredHotspot.primaryIssue}</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Live Leaflet Map View with authentic coordinates */
        <div className="w-full h-[280px] sm:h-[300px] lg:h-[330px] rounded-xl overflow-hidden border border-slate-200/80">
          <MapContainer
            center={colomboCenter}
            zoom={12}
            scrollWheelZoom={false}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {hotspots.map((spot) => (
              <CircleMarker
                key={spot.id}
                center={[spot.lat, spot.lng]}
                radius={spot.svgRadius * 0.75}
                pathOptions={{
                  color: spot.color,
                  fillColor: spot.color,
                  fillOpacity: 0.45,
                  stroke: false,
                }}
                eventHandlers={{
                  click: () => onSelectArea?.(spot),
                }}
              >
                {spot.label && (
                  <Tooltip permanent direction="center" className="bg-transparent border-0 shadow-none font-bold text-slate-900 text-xs">
                    {spot.label}
                  </Tooltip>
                )}
                <Popup>
                  <div className="text-sm p-1">
                    <strong className="text-base text-slate-900">{spot.name}</strong>
                    <div className="mt-1 text-slate-600">
                      <div>Open issues: <span className="font-semibold text-red-600">{spot.openIssues}</span></div>
                      <div>Resolved issues: <span className="font-semibold text-emerald-600">{spot.resolvedIssues}</span></div>
                      <div>Avg turnaround: <span className="font-semibold">{spot.avgResolution}</span></div>
                      <div>Primary: {spot.primaryIssue}</div>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      )}
    </div>
  )
}
