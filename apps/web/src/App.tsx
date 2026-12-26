import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, Route, Routes } from 'react-router-dom';
import { authApi } from './api/endpoints';
import { AdminPage } from './pages/AdminPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PlayerPage } from './pages/PlayerPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { RegisterPage } from './pages/RegisterPage';
import { RequestsPage } from './pages/RequestsPage';
import { SetupPage } from './pages/SetupPage';
import { TitleDetailPage } from './pages/TitleDetailPage';
import { useAuthStore } from './stores/authStore';

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco flex items-center justify-center">
      <div className="text-sm font-mono text-brand-arena animate-pulse">
        Conectando con CondorTV...
      </div>
    </div>
  );
}

export function App() {
  const { accessToken, user, activeProfile, setProfiles, setUser } = useAuthStore();

  const statusQuery = useQuery({
    queryKey: ['auth', 'status'],
    queryFn: authApi.status,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const meQuery = useQuery({
    queryKey: ['auth', 'me', accessToken],
    queryFn: authApi.me,
    enabled: Boolean(accessToken),
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (meQuery.data) {
      setUser(meQuery.data.user);
      setProfiles(meQuery.data.profiles);
    }
  }, [meQuery.data, setProfiles, setUser]);

  if (statusQuery.isPending) {
    return <FullScreenLoader />;
  }

  const needsSetup = statusQuery.data?.needsSetup ?? false;
  const isAuthenticated = Boolean(accessToken && user);

  return (
    <Routes>
      <Route path="/diagnostics" element={<DiagnosticsPage />} />

      <Route
        path="/setup"
        element={needsSetup ? <SetupPage /> : <Navigate to={isAuthenticated ? '/' : '/login'} replace />}
      />

      <Route
        path="/login"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : isAuthenticated ? (
            <Navigate to={activeProfile ? '/' : '/profiles'} replace />
          ) : (
            <LoginPage />
          )
        }
      />

      <Route
        path="/register"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : isAuthenticated ? (
            <Navigate to="/profiles" replace />
          ) : (
            <RegisterPage />
          )
        }
      />

      <Route
        path="/profiles"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : (
            <ProfilesPage />
          )
        }
      />

      <Route
        path="/admin"
        element={
          !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : user?.role !== 'ADMIN' ? (
            <Navigate to="/" replace />
          ) : (
            <AdminPage />
          )
        }
      />

      <Route
        path="/title/:id"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : !activeProfile ? (
            <Navigate to="/profiles" replace />
          ) : (
            <TitleDetailPage />
          )
        }
      />

      <Route
        path="/watch/:mediaFileId"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : !activeProfile ? (
            <Navigate to="/profiles" replace />
          ) : (
            <PlayerPage />
          )
        }
      />

      <Route
        path="/requests"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : !activeProfile ? (
            <Navigate to="/profiles" replace />
          ) : (
            <RequestsPage />
          )
        }
      />

      <Route
        path="/"
        element={
          needsSetup ? (
            <Navigate to="/setup" replace />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : !activeProfile ? (
            <Navigate to="/profiles" replace />
          ) : (
            <HomePage />
          )
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
