import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { clearToken, getToken, setToken } from '../api/client.js'
import { fetchCurrentUser } from '../api/auth.js'

const AuthContext = createContext(null)
const KEY = 'cityfix_user'

function normalizeUser(u) {
  if (!u) return null
  const dept = u.dept ?? u.department ?? null
  return { ...u, dept, department: dept }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return normalizeUser(JSON.parse(localStorage.getItem(KEY))) } catch { return null }
  })
  const [token, setTokenState] = useState(() => getToken())
  const [loading, setLoading] = useState(() => Boolean(getToken()))

  const login = useCallback((u, nextToken) => {
    const normalized = normalizeUser(u)
    setUser(normalized)
    localStorage.setItem(KEY, JSON.stringify(normalized))
    if (nextToken) {
      setToken(nextToken)
      setTokenState(nextToken)
    }
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    setTokenState(null)
    localStorage.removeItem(KEY)
    clearToken()
  }, [])

  const refreshUser = useCallback(async () => {
    if (!getToken()) return null
    const data = await fetchCurrentUser()
    const normalized = normalizeUser(data.user)
    setUser(normalized)
    localStorage.setItem(KEY, JSON.stringify(normalized))
    return normalized
  }, [])

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    fetchCurrentUser()
      .then((data) => {
        if (cancelled) return
        const normalized = normalizeUser(data.user)
        setUser(normalized)
        localStorage.setItem(KEY, JSON.stringify(normalized))
      })
      .catch((err) => {
        if (cancelled) return
        if (err?.status === 401) {
          logout()
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token, logout])

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
