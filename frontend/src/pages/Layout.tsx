import { AnimatePresence, motion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { RoleBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { navForRole } from '../lib/roles';

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const items = navForRole(user?.rol);

  return (
    <div className="app-layout light">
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
            <NavLink key={item.to} to={item.to} end={item.to === '/'}>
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
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            className="page-wrap"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
