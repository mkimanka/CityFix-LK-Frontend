import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function CenterUpdater({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng], map.getZoom())
  }, [map, lat, lng])
  return null
}

/** Single-location Leaflet map preview used in TaskDetail and TicketDetail. */
export default function LocationPinMap({
  lat,
  lng,
  color = '#dc2626',
  zoom = 16,
  className = 'h-[200px] sm:h-[220px]',
}) {
  return (
    <div className={`relative isolate z-0 w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 ${className}`}>
      <MapContainer
        center={[lat, lng]}
        zoom={zoom}
        minZoom={12}
        maxZoom={18}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <CenterUpdater lat={lat} lng={lng} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker
          center={[lat, lng]}
          radius={18}
          pathOptions={{
            stroke: false,
            fillColor: color,
            fillOpacity: 0.22,
            interactive: false,
          }}
        />
        <CircleMarker
          center={[lat, lng]}
          radius={8}
          pathOptions={{
            color: '#ffffff',
            weight: 2.5,
            fillColor: color,
            fillOpacity: 1,
          }}
        />
      </MapContainer>
    </div>
  )
}
