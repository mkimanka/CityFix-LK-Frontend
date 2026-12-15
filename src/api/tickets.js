import { api } from './client.js'

export function fetchNearbyTickets({ lat, lng, radius = 2000 }) {
  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius: String(radius),
  })
  return api.get(`/tickets/nearby?${qs.toString()}`)
}

export function fetchTicketById(id) {
  return api.get(`/tickets/${encodeURIComponent(String(id))}`)
}

export function createTicket({ photo, lat, lng, category, title, description, address, ward }) {
  const fd = new FormData()
  fd.append('photo', photo)
  fd.append('lat', String(lat))
  fd.append('lng', String(lng))
  if (category) fd.append('category', category)
  if (title) fd.append('title', title)
  if (description) fd.append('description', description)
  if (address) fd.append('address', address)
  if (ward) fd.append('ward', ward)
  return api.post('/tickets', fd)
}
