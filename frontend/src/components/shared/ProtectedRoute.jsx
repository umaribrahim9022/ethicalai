import { Navigate, Outlet } from "react-router-dom"
import useAuthStore from "../../store/authStore"

export default function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, role, user } = useAuthStore()

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.verified === false) {
    return <Navigate to="/login" replace state={{ unverifiedEmail: user.email }} />
  }
  if (!allowedRoles.includes(role)) return <Navigate to="/login" replace />

  return <Outlet />
}