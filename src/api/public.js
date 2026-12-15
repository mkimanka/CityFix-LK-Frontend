import { api } from './client.js'

export function fetchPublicStats() {
  return api.get('/public/stats', { auth: false })
}

export function fetchPublicHeatmap(category) {
  const query = category ? `?category=${encodeURIComponent(category)}` : ''
  return api.get(`/public/heatmap${query}`, { auth: false })
}
