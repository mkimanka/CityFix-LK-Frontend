import { api } from './client.js'

export function registerCitizen({ name, email, phone, password, ward, language = 'en' }) {
  return api.post('/auth/register', {
    name,
    email: email || undefined,
    phone: phone || undefined,
    password,
    ward: ward || undefined,
    language,
  })
}

export function loginUser({ identifier, password }) {
  return api.post('/auth/login', { identifier, password })
}

export function fetchCurrentUser() {
  return api.get('/auth/me')
}

export function requestPasswordReset(identifier) {
  return api.post('/auth/forgot-password', { identifier }, { auth: false })
}

export function resetPassword({ identifier, code, newPassword }) {
  return api.post('/auth/reset-password', { identifier, code, newPassword }, { auth: false })
}
