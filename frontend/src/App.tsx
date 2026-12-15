import { Link, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import PlaceholderPage from './pages/PlaceholderPage';

export default function App() {
  return (
    <div className="min-h-screen">
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes: both roles */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <nav className="flex items-center gap-4 border-b bg-white px-4 py-3 text-sm">
                <Link to="/" className="font-semibold">Absensi</Link>
                <Link to="/attendance">Absensi Saya</Link>
                <Link to="/employees">Karyawan</Link>
                <Link to="/monitoring">Monitoring</Link>
              </nav>
              <PlaceholderPage title="Dashboard" />
            </ProtectedRoute>
          }
        />

        {/* Employee routes */}
        <Route
          path="/attendance"
          element={
            <ProtectedRoute allowedRoles={['EMPLOYEE', 'HRD_ADMIN']}>
              <PlaceholderPage title="Absensi WFH" />
            </ProtectedRoute>
          }
        />

        {/* HRD Admin routes */}
        <Route
          path="/employees"
          element={
            <ProtectedRoute allowedRoles={['HRD_ADMIN']}>
              <PlaceholderPage title="Master Data Karyawan" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/monitoring"
          element={
            <ProtectedRoute allowedRoles={['HRD_ADMIN']}>
              <PlaceholderPage title="Monitoring Absensi" />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<PlaceholderPage title="404 Not Found" />} />
      </Routes>
    </div>
  );
}
