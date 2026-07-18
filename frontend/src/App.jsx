import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import useAuthStore from './store/authStore';
import { initSocket } from './services/socket';

/* ── Auth screens (no layout wrapper) ───────────────────────── */
import LoginPage        from './pages/LoginPage';
import RegisterPage     from './pages/RegisterPage';
import AuthorityLogin   from './pages/authority/AuthorityLogin';

/* ── Citizen screens ─────────────────────────────────────────── */
import Layout          from './components/Layout';
import LandingPage     from './pages/LandingPage';
import ReportPage      from './pages/citizen/ReportPage';
import TrackPage       from './pages/citizen/TrackPage';

/* ── Authority screens ───────────────────────────────────────── */
import AuthorityDashboard from './pages/authority/AuthorityDashboard';

/* ── Route guards ─────────────────────────────────────────────── */
function PrivateRoute({ children, requiredRole }) {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace />;
  if (requiredRole && user.role !== requiredRole && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, token } = useAuthStore();
  if (token && user?.name) {
    return <Navigate to={user.role === 'authority' ? '/authority/dashboard' : '/'} replace />;
  }
  return children;
}

export default function App() {
  const { token } = useAuthStore();

  useEffect(() => {
    if (token) initSocket(token);
  }, [token]);

  return (
    <Routes>
      {/* ── Auth screens (standalone, no shared layout) ──── */}
      <Route path="/login" element={
        <PublicOnlyRoute><LoginPage /></PublicOnlyRoute>
      } />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/authority/login" element={
        <PublicOnlyRoute><AuthorityLogin /></PublicOnlyRoute>
      } />

      {/* ── Authority portal ──────────────────────────────── */}
      <Route path="/authority" element={<Navigate to="/authority/dashboard" replace />} />
      <Route path="/authority/dashboard" element={
        <PrivateRoute requiredRole="authority">
          <AuthorityDashboard />
        </PrivateRoute>
      } />

      {/* ── Citizen app (with shared Layout) ─────────────── */}
      <Route path="/" element={<Layout />}>
        <Route index element={<LandingPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="track"  element={
          <PrivateRoute><TrackPage /></PrivateRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
