import { useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from './api/axios';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminAttendancePage } from './pages/AdminAttendancePage';
import { AdminEmployeesPage } from './pages/AdminEmployeesPage';
import { EmployeeAttendancePage } from './pages/EmployeeAttendancePage';
import { LoginPage } from './pages/LoginPage';
import { SupervisorAuditPage } from './pages/SupervisorAuditPage';
import { homePathForRole } from './types';

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  return <Navigate to={homePathForRole(user.role)} replace />;
}

function AppRoutes() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      navigate('/login', { replace: true });
    });
  }, [logout, navigate]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route
        path="/employee/attendance"
        element={
          <ProtectedRoute roles={['EMPLOYEE']}>
            <Layout>
              <EmployeeAttendancePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/employees"
        element={
          <ProtectedRoute roles={['ADMIN_HRD']}>
            <Layout>
              <AdminEmployeesPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/attendance"
        element={
          <ProtectedRoute roles={['ADMIN_HRD']}>
            <Layout>
              <AdminAttendancePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/supervisor/audit"
        element={
          <ProtectedRoute roles={['SUPERVISOR']}>
            <Layout>
              <SupervisorAuditPage />
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ToastProvider>
  );
}
