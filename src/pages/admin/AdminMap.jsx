import { Fragment, useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { NATIONAL_OFFICE_LOCATIONS } from '../../data/superadminWorkflowData.js'

function FitOfficesBounds({ offices }) {
  const map = useMap()
  useEffect(() => {
    if (offices.length === 0) return
    map.fitBounds(
      offices.map((o) => [o.lat, o.lng]),
      { padding: [36, 36], maxZoom: 12 }
    )
  }, [map, offices])
  return null
}

export default function AdminMap() {
  const [districtFilter, setDistrictFilter] = useState('All') // 'All' | 'Colombo' | 'Gampaha' | 'Kalutara'
  const [selectedId, setSelectedId] = useState(NATIONAL_OFFICE_LOCATIONS[0].id)

  const visibleOffices = useMemo(() => {
    if (districtFilter === 'All') return NATIONAL_OFFICE_LOCATIONS
    return NATIONAL_OFFICE_LOCATIONS.filter((o) => o.district === districtFilter)
  }, [districtFilter])

  const selectedOffice =
    visibleOffices.find((o) => o.id === selectedId) || visibleOffices[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Western Province coverage map
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Onboarded Western Province authorities, active engineers, and SLA breach hotspots across Colombo, Gampaha, and Kalutara.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100/90 rounded-2xl border border-slate-200/60 shadow-2xs self-start">
          {[
            { id: 'All', label: 'Western Province' },
            { id: 'Colombo', label: 'Colombo' },
            { id: 'Gampaha', label: 'Gampaha' },
            { id: 'Kalutara', label: 'Kalutara' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDistrictFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                districtFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 shadow-2xs">
          <div className="relative isolate z-0 w-full h-[380px] sm:h-[460px] lg:h-[520px] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100">
            <MapContainer
              center={[6.95, 80.05]}
              zoom={9}
              minZoom={7}
              maxZoom={15}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <FitOfficesBounds offices={visibleOffices} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {visibleOffices.map((off) => {
                const color = !off.active
                  ? '#94a3b8'
                  : off.slaBreaches >= 4
                  ? '#dc2626'
                  : off.slaBreaches >= 1
                  ? '#d97706'
                  : '#0f766e'
                const isSelected = selectedId === off.id

                return (
                  <Fragment key={off.id}>
                    <CircleMarker
                      center={[off.lat, off.lng]}
                      radius={isSelected ? 20 : 14}
                      pathOptions={{
                        stroke: false,
                        fillColor: color,
                        fillOpacity: 0.25,
                        interactive: false,
                      }}
                    />
                    <CircleMarker
                      center={[off.lat, off.lng]}
                      radius={isSelected ? 10 : 8}
                      pathOptions={{
                        color: '#ffffff',
                        weight: 2.5,
                        fillColor: color,
                        fillOpacity: 1,
                      }}
                      eventHandlers={{
                        click: () => setSelectedId(off.id),
                      }}
                    />
                  </Fragment>
                )
              })}
            </MapContainer>
          </div>

          <div className="flex flex-wrap items-center gap-5 mt-3 px-1 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" />
              High SLA breaches (4+)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
              Moderate breaches (1–3)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0f766e]" />
              Healthy (0 breaches)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#94a3b8]" />
              Not onboarded yet
            </span>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {selectedOffice && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f766e]">
                  {selectedOffice.authority}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    selectedOffice.active
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {selectedOffice.active ? 'Active' : 'Onboarding pending'}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {selectedOffice.name}
              </h2>
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">Open</div>
                  <div className="text-base font-bold text-slate-900">
                    {selectedOffice.openTickets}
                  </div>
                </div>
                <div className="rounded-xl bg-red-50 p-2.5">
                  <div className="text-[11px] text-red-700">Breaches</div>
                  <div className="text-base font-bold text-red-700">
                    {selectedOffice.slaBreaches}
                  </div>
                </div>
                <div className="rounded-xl bg-teal-50 p-2.5">
                  <div className="text-[11px] text-[#0f766e]">Engineers</div>
                  <div className="text-base font-bold text-[#0f766e]">
                    {selectedOffice.engineers}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              Regional offices ({visibleOffices.length})
            </h3>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
              {visibleOffices.map((off) => (
                <button
                  key={off.id}
                  type="button"
                  onClick={() => setSelectedId(off.id)}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors flex items-center justify-between ${
                    selectedId === off.id
                      ? 'bg-teal-50/70 border-teal-200'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="font-bold text-slate-900">{off.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {off.openTickets} open · {off.slaBreaches} breaches
                    </div>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      !off.active
                        ? 'bg-slate-400'
                        : off.slaBreaches >= 4
                        ? 'bg-red-600'
                        : off.slaBreaches >= 1
                        ? 'bg-amber-500'
                        : 'bg-[#0f766e]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
