import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './lib/roles';
import { queryClient } from './queryClient';
import { Layout } from './pages/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CompaniesPage } from './pages/crm/CompaniesPage';
import { CompanyDetailPage } from './pages/crm/CompanyDetailPage';
import { ProjectsPage } from './pages/erp/ProjectsPage';
import { ActividadesPage } from './pages/actividades/ActividadesPage';
import { UsersPage } from './pages/admin/UsersPage';
import { TeamPage } from './pages/admin/TeamPage';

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
        <Route path="crm/empresas" element={<CompaniesPage />} />
        <Route path="crm/empresas/:id" element={<CompanyDetailPage />} />
        <Route path="erp/proyectos" element={<ProjectsPage />} />
        <Route
          path="admin/usuarios"
          element={
            <RoleRoute roles={['SUPERADMIN']}>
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
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
