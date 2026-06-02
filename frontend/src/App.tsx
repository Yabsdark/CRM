import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { ThemeProvider } from './context/ThemeContext';
import type { UserRole } from './lib/roles';
import { queryClient } from './queryClient';
import { Layout } from './pages/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CompaniesPage } from './pages/crm/CompaniesPage';
import { CompanyDetailPage } from './pages/crm/CompanyDetailPage';
import { ActividadesPage } from './pages/actividades/ActividadesPage';
import { UsersPage } from './pages/admin/UsersPage';
import { TeamPage } from './pages/admin/TeamPage';
import { AdminSecurityPage } from './pages/admin/AdminSecurityPage';
import { PasswordSetupPage } from './pages/PasswordSetupPage';
import { UserProfilePage } from './pages/admin/UserProfilePage';
import { AnalyticsHubPage } from './pages/analytics/AnalyticsHubPage';
import { ApprovalsPage } from './pages/operacion/ApprovalsPage';
import { ProjectBaseActivitiesBoardPage } from './pages/proyectos/ProjectBaseActivitiesBoardPage';
import { PeopleIncidentsPage } from './pages/people/PeopleIncidentsPage';
import { PeopleLeavePage } from './pages/people/PeopleLeavePage';
import { PeopleEvaluationsPage } from './pages/people/PeopleEvaluationsPage';
import { KnowledgePage } from './pages/knowledge/KnowledgePage';

function PrivateRoute({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RoleRoute({
  roles,
  children,
}: {
  roles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user?.rol || !roles.includes(user.rol)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/password-setup" element={<PasswordSetupPage />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="actividades" element={<ActividadesPage />} />
        <Route path="analitica" element={<AnalyticsHubPage />} />
        <Route
          path="proyectos/actividades-base"
          element={
            <RoleRoute roles={['SUPERVISOR', 'DIRECCION', 'SUPERADMIN']}>
              <ProjectBaseActivitiesBoardPage />
            </RoleRoute>
          }
        />
        <Route
          path="operacion/aprobaciones"
          element={
            <RoleRoute roles={['SUPERVISOR', 'DIRECCION', 'SUPERADMIN']}>
              <ApprovalsPage />
            </RoleRoute>
          }
        />
        <Route path="crm/empresas" element={<CompaniesPage />} />
        <Route path="crm/empresas/:id" element={<CompanyDetailPage />} />
        <Route path="people/incidencias" element={<PeopleIncidentsPage />} />
        <Route path="people/ausencias" element={<PeopleLeavePage />} />
        <Route path="people/evaluaciones" element={<PeopleEvaluationsPage />} />
        <Route path="conocimiento" element={<KnowledgePage />} />
        <Route
          path="admin/seguridad"
          element={
            <RoleRoute roles={['SUPERADMIN']}>
              <AdminSecurityPage />
            </RoleRoute>
          }
        />
        <Route
          path="admin/usuarios/:userId"
          element={
            <RoleRoute roles={['SUPERADMIN', 'DIRECCION']}>
              <UserProfilePage />
            </RoleRoute>
          }
        />
        <Route
          path="admin/usuarios"
          element={
            <RoleRoute roles={['SUPERADMIN', 'DIRECCION']}>
              <UsersPage />
            </RoleRoute>
          }
        />
        <Route
          path="admin/equipo"
          element={
            <RoleRoute roles={['SUPERADMIN', 'DIRECCION']}>
              <TeamPage />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <NotificationsProvider>
          <ThemeProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ThemeProvider>
        </NotificationsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
