import { api } from './client.js'

export function fetchCrews(department) {
  const qs = department ? `?department=${encodeURIComponent(department)}` : ''
  return api.get(`/crews${qs}`)
}

export function createCrew({ code, region }) {
  return api.post('/crews', { code, region: region || undefined })
}
