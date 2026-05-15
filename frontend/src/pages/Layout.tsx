import { motion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { RoleBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { navForRole } from '../lib/roles';

function layoutUserInitials(
  nombre?: string | null,
  apellido?: string | null,
): string {
  const a = (nombre?.trim()?.[0] ?? '').toUpperCase();
  const b = (apellido?.trim()?.[0] ?? '').toUpperCase();
  const s = `${a}${b}`;
  return s || '?';
}

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { resolvedTheme } = useTheme();
  const items = navForRole(user?.rol);

  /** Oscuro en toda la app (Analítica, inicio, CRM…) — misma shell que Actividades oscuro. */
  const isDark = resolvedTheme === 'dark';

  return (
    <div
      className={
        isDark ? 'app-layout app-layout--dashboard-dark' : 'app-layout light'
      }
    >
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">◇</span>
          <div>
            <div className="brand-title">ERP · CRM</div>
            <div className="brand-sub">Servicios profesionales</div>
          </div>
        </div>
        <nav>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => {
                const usuariosNested =
                  item.to === '/admin/usuarios' &&
                  location.pathname.startsWith('/admin/usuarios');
                const peopleNested =
                  item.to.startsWith('/people/') &&
                  location.pathname.startsWith(item.to);
                return isActive || usuariosNested || peopleNested
                  ? 'active'
                  : undefined;
              }}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-pill">
            <div>
              {user?.nombre} {user?.apellido}
            </div>
            {user?.rol && <RoleBadge rol={user.rol} />}
          </div>
          <button type="button" className="link-btn" onClick={() => logout()}>
            Salir
          </button>
        </div>
      </aside>
      <main className="main">
        <div className="crm-layout-tools" aria-label="Herramientas">
          <ThemeToggleButton />
          {user && (
            <div
              className="crm-layout-user-avatar"
              title={`${user.nombre} ${user.apellido ?? ''}`.trim()}
              aria-hidden
            >
              {layoutUserInitials(user.nombre, user.apellido)}
            </div>
          )}
          <NotificationBell />
        </div>
        <motion.div
          key={location.pathname}
          className={
            location.pathname.startsWith('/actividades')
              ? 'page-wrap page-wrap--dashboard'
              : 'page-wrap'
          }
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}
