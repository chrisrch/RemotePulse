import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homePathForRole, type Role } from '../types';

interface Props {
  children: ReactNode;
  roles?: Role[];
}

/** Route guard: redirects unauthenticated users to /login and enforces roles. */
export function ProtectedRoute({ children, roles }: Props) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(user.role)) {
    // Logged in but wrong role -> send to their own home
    return <Navigate to={homePathForRole(user.role)} replace />;
  }
  return <>{children}</>;
}
