import { motion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { RoleBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { navForRole } from '../lib/roles';

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const items = navForRole(user?.rol);

  const dashboardDark = location.pathname.startsWith('/actividades');

  return (
    <div
      className={
        dashboardDark ? 'app-layout app-layout--dashboard-dark' : 'app-layout light'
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
                return isActive || usuariosNested ? 'active' : undefined;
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
