import { api } from './client.js'

export function fetchNotifications() {
  return api.get('/notifications')
}

export function markAllNotificationsRead() {
  return api.post('/notifications/read-all')
}

export function formatNotifTime(iso) {
  if (!iso) return 'Just now'
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const hrs = Math.round(diffMin / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}
