import { Navigate, useLocation } from 'react-router-dom'

interface PrivateRouteProps {
  children: React.ReactNode
}

/**
 * 路由守卫：未登录时重定向到 /login，并记录来源路径
 */
export default function PrivateRoute({ children }: PrivateRouteProps) {
  const location = useLocation()
  const token = localStorage.getItem('token')

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}
