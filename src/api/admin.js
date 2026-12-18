import { api } from './client.js'

export function fetchAdminOverview() {
  return api.get('/admin/overview')
}

export function fetchAdminUsers() {
  return api.get('/admin/users')
}

export function createAdminUser({ name, email, phone, password, role, department, crewId }) {
  return api.post('/admin/users', {
    name,
    email: email || undefined,
    phone: phone || undefined,
    password,
    role,
    department: role === 'admin' ? undefined : department,
    ...(crewId ? { crewId: Number(crewId) } : {}),
  })
}

export function updateAdminUser(id, payload) {
  return api.patch(`/admin/users/${encodeURIComponent(String(id))}`, payload)
}

export function fetchAdminOffices() {
  return api.get('/admin/offices')
}

export function updateAdminOffice(id, { active }) {
  return api.patch(`/admin/offices/${encodeURIComponent(String(id))}`, {
    active: Boolean(active),
  })
}

export function fetchAdminCategories() {
  return api.get('/admin/categories')
}

export function updateCategorySla(id, { priority, hours }) {
  return api.put(`/admin/categories/${encodeURIComponent(String(id))}/sla`, {
    priority,
    hours: Number(hours),
  })
}

export function fetchAdminAuditLogs() {
  return api.get('/admin/audit-logs')
}

export function fetchAdminEscalations() {
  return api.get('/admin/escalations')
}

export function fetchAdminBroadcasts() {
  return api.get('/admin/broadcasts')
}

export function createAdminBroadcast({ title, body, audience = 'all' }) {
  return api.post('/admin/broadcasts', { title, body, audience })
}

export function formatAuditDetails(details) {
  if (!details) return ''
  if (typeof details === 'string') return details
  if (typeof details !== 'object') return String(details)
  const parts = Object.entries(details)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
  return parts.join(', ')
}

export function mapAuditCategory(action, target = '', details = null) {
  const a = String(action || '').toLowerCase()
  const t = String(target || '').toLowerCase()

  if (a.includes('user') || a.includes('login') || a.includes('auth') || a.includes('password')) {
    return 'Security'
  }
  if (a.includes('assign') || a.includes('verify') || a.includes('reject proof') || a.includes('dispatch')) {
    return 'Dispatch'
  }
  if (a.includes('sla') || a.includes('escalat') || (a.includes('settings') && (t.startsWith('category') || (details && details.priority)))) {
    return 'SLA'
  }
  if (a.includes('transfer') || a.includes('crew') || t.startsWith('office:')) {
    return 'Offices'
  }
  return 'Config'
}

export function formatAuditTimestamp(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString('en-LK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
