import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: Array<'EMPLOYEE' | 'HRD_ADMIN'>;
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const location = useLocation();
  const token = localStorage.getItem('access_token');

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles?.length) {
    const role = localStorage.getItem('user_role');
    if (!role || !allowedRoles.includes(role as 'EMPLOYEE' | 'HRD_ADMIN')) {
      return <Navigate to="/" replace />;
    }
  }

  return <>{children}</>;
}
