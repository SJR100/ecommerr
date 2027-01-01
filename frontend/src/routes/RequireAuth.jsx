import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function RequireAuth() {
  const { user, ready } = useApp()
  const location = useLocation()
  if (!ready) return <p className="wrap mt-10">Loading…</p>
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}
