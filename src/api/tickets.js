import { api } from './client.js'

export function fetchTickets({ status, category, tab } = {}) {
  const qs = new URLSearchParams()
  if (status) qs.set('status', status)
  if (category) qs.set('category', category)
  if (tab) qs.set('tab', tab)
  const query = qs.toString()
  return api.get(`/tickets${query ? `?${query}` : ''}`)
}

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

export function upvoteTicket(id) {
  return api.post(`/tickets/${encodeURIComponent(String(id))}/upvote`)
}

export function addTicketComment(id, body) {
  return api.post(`/tickets/${encodeURIComponent(String(id))}/comments`, { body })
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
