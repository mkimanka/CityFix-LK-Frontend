import { createContext, useContext, useState } from 'react'

// Fake auth for the prototype. Replace login/logout with real API calls later.
const AuthContext = createContext(null)
const KEY = 'cityfix_user'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
  })

  const login = (u) => { setUser(u); localStorage.setItem(KEY, JSON.stringify(u)) }
  const logout = () => { setUser(null); localStorage.removeItem(KEY) }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
