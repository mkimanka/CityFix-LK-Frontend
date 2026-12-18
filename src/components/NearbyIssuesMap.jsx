import { Fragment, useEffect, useState } from 'react'
import { MapContainer, TileLayer, Circle, CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const DEFAULT_USER_COORDS = [6.8895, 79.908]

const SEVERITY_META = {
  Critical: { color: '#dc2626', halo: 'rgba(220, 38, 38, 0.24)' },
  High: { color: '#ea580c', halo: 'rgba(234, 88, 12, 0.24)' },
  Medium: { color: '#d97706', halo: 'rgba(217, 119, 6, 0.24)' },
  Low: { color: '#16a34a', halo: 'rgba(22, 163, 74, 0.24)' },
}

function RadiusZoomController({ center, radiusM }) {
  const map = useMap()

  useEffect(() => {
    const zoom =
      radiusM <= 500 ? 16 : radiusM <= 1000 ? 15 : radiusM <= 2000 ? 14 : radiusM <= 5000 ? 13 : 12
    map.setView(center, zoom, { animate: true })
  }, [map, center[0], center[1], radiusM])

  return null
}

function MapClickRecenter({ onMoveCenter }) {
  useMapEvents({
    click(e) {
      onMoveCenter?.([
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5)),
      ])
    },
  })
  return null
}

export default function NearbyIssuesMap({
  issues,
  center = DEFAULT_USER_COORDS,
  onMoveCenter,
  selectedIssueId,
  hoveredIssueId,
  onSelectIssue,
  onHoverIssue,
  youAreHereLabel = 'You are here',
  radiusM = 2000,
}) {
  const [localHovered, setLocalHovered] = useState(null)
  const activeHover = issues.find((i) => i.id === (hoveredIssueId || localHovered))

  return (
    <div className="relative isolate z-0 w-full h-[320px] sm:h-[370px] lg:h-[400px] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 select-none">
      <MapContainer
        center={center}
        zoom={14}
        minZoom={9}
        maxZoom={18}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
      >
        <RadiusZoomController center={center} radiusM={radiusM} />
        <MapClickRecenter onMoveCenter={onMoveCenter} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Search Radius Ring */}
        <Circle
          center={center}
          radius={radiusM}
          pathOptions={{
            color: '#2563eb',
            weight: 1.5,
            dashArray: '5 5',
            fillColor: '#3b82f6',
            fillOpacity: 0.07,
            interactive: false,
          }}
        />

        {/* User Location Halo + Pin */}
        <CircleMarker
          center={center}
          radius={18}
          pathOptions={{
            stroke: false,
            fillColor: '#3b82f6',
            fillOpacity: 0.22,
            interactive: false,
          }}
        />
        <CircleMarker
          center={center}
          radius={7}
          pathOptions={{
            color: '#ffffff',
            weight: 2.5,
            fillColor: '#2563eb',
            fillOpacity: 1,
            interactive: false,
          }}
        >
          <Tooltip
            permanent
            direction="bottom"
            offset={[0, 8]}
            className="cityfix-map-label notranslate"
          >
            <span>{youAreHereLabel}</span>
          </Tooltip>
        </CircleMarker>

        {/* Nearby Issue Markers */}
        {issues.map((issue) => {
          const isActive =
            selectedIssueId === issue.id || (hoveredIssueId || localHovered) === issue.id
          const meta = SEVERITY_META[issue.severity] || SEVERITY_META.Low
          const lat = issue.lat ?? center[0]
          const lng = issue.lng ?? center[1]

          return (
            <Fragment key={issue.id}>
              {isActive && (
                <CircleMarker
                  center={[lat, lng]}
                  radius={17}
                  pathOptions={{
                    stroke: false,
                    fillColor: meta.color,
                    fillOpacity: 0.24,
                    interactive: false,
                  }}
                />
              )}
              <CircleMarker
                center={[lat, lng]}
                radius={isActive ? 11 : 9}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2.5,
                  fillColor: meta.color,
                  fillOpacity: 1,
                }}
                eventHandlers={{
                  mouseover: () => {
                    setLocalHovered(issue.id)
                    onHoverIssue?.(issue.id)
                  },
                  mouseout: () => {
                    setLocalHovered(null)
                    onHoverIssue?.(null)
                  },
                  click: () => onSelectIssue?.(issue),
                }}
              />
            </Fragment>
          )
        })}
      </MapContainer>

      {/* Floating Hover Summary Card (always mounted, notranslate-safe) */}
      <div
        className={`absolute bottom-3 left-3 z-[1000] pointer-events-none bg-slate-900/95 text-white text-xs rounded-xl py-2 px-3 shadow-xl border border-slate-700/80 max-w-[260px] transition-opacity duration-150 notranslate ${
          activeHover ? 'opacity-100' : 'opacity-0'
        }`}
        translate="no"
      >
        <div className="font-bold text-white leading-snug">
          <span>{activeHover?.title || ''}</span>
        </div>
        <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
          <span>{activeHover?.distanceText || ''}</span>
          <span>·</span>
          <span>{activeHover?.status || ''}</span>
        </div>
      </div>
    </div>
  )
}
