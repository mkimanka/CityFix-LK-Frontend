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

export function assignTicket(id, { engineerId, crewId }) {
  return api.patch(`/tickets/${encodeURIComponent(String(id))}/assign`, {
    engineerId,
    ...(crewId != null ? { crewId } : {}),
  })
}

export function startTicketWork(id) {
  return api.patch(`/tickets/${encodeURIComponent(String(id))}/status`)
}

export function submitTicketProof(id, { photo, lat, lng, notes }) {
  const fd = new FormData()
  fd.append('photo', photo)
  if (Number.isFinite(Number(lat))) fd.append('lat', String(lat))
  if (Number.isFinite(Number(lng))) fd.append('lng', String(lng))
  if (notes) fd.append('notes', notes)
  return api.post(`/tickets/${encodeURIComponent(String(id))}/proof`, fd)
}

export function verifyTicket(id, { approve, reason }) {
  return api.post(`/tickets/${encodeURIComponent(String(id))}/verify`, {
    approve: Boolean(approve),
    ...(reason ? { reason } : {}),
  })
}

export function transferTicket(id, { toDept, reason }) {
  return api.post(`/tickets/${encodeURIComponent(String(id))}/transfer`, {
    toDept,
    ...(reason ? { reason } : {}),
  })
}

export function fetchTransfers(department) {
  const qs = department ? `?department=${encodeURIComponent(department)}` : ''
  return api.get(`/tickets/transfers${qs}`)
}

export function decideTransfer(transferId, { approve }) {
  return api.post(`/tickets/transfers/${encodeURIComponent(String(transferId))}/decision`, {
    approve: Boolean(approve),
  })
}

export function classifyTicketPhoto(photo) {
  const fd = new FormData()
  fd.append('photo', photo)
  return api.post('/tickets/classify', fd)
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
