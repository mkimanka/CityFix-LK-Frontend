import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getRole } from '../data/departments.js'

// Only lets the given role in; others go to login or to their own home.
export default function ProtectedRoute({ role }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={getRole(user.role).home} replace />
  return <Outlet />
}
