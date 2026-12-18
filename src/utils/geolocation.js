// Uses watchPosition briefly with maximumAge: 0 to get the most accurate fix
// instead of accepting the first stale/coarse IP geolocation reading.
export function getAccuratePosition({ desiredAccuracyM = 35, maxWaitMs = 4000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'))
      return
    }

    let best = null
    let settled = false
    let watchId = null

    const finish = (pos, err) => {
      if (settled) return
      settled = true
      if (watchId !== null) navigator.geolocation.clearWatch(watchId)
      clearTimeout(timer)
      if (pos) {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy || 0),
        })
      } else {
        reject(err || new Error('Unable to determine your location.'))
      }
    }

    const timer = setTimeout(() => {
      if (best) finish(best)
      else finish(null, new Error('Location request timed out.'))
    }, maxWaitMs)

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) {
          best = pos
        }
        if (pos.coords.accuracy <= desiredAccuracyM) {
          finish(pos)
        }
      },
      (err) => {
        if (best) finish(best)
        else {
          const msg =
            err.code === 1
              ? 'Location permission denied. Allow location access or click the map to pin manually.'
              : 'Could not read GPS location. Search your area or click the map to pin manually.'
          finish(null, new Error(msg))
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: maxWaitMs }
    )
  })
}

export function formatAccuracy(meters) {
  if (!meters || !Number.isFinite(meters)) return ''
  if (meters < 1000) return `±${Math.round(meters)} m`
  return `±${(meters / 1000).toFixed(1)} km`
}

export async function searchSriLankaPlace(query) {
  const q = query?.trim()
  if (!q) return []
  const params = new URLSearchParams({
    format: 'jsonv2',
    q,
    countrycodes: 'lk',
    limit: '5',
    addressdetails: '1',
  })
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error('Address search failed')
  const data = await res.json()
  return (Array.isArray(data) ? data : []).map((item) => ({
    lat: Number(item.lat),
    lng: Number(item.lon),
    label: item.display_name,
  }))
}
