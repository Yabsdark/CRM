import { AnimatePresence, motion } from 'motion/react';
import { useNotifications } from '../../context/NotificationsContext';
import { crmCapabilities } from '../../lib/crmCapabilities';
import type { UserRole } from '../../lib/roles';

function severityClass(s: string) {
  if (s === 'critical') return 'crm-notif--crit';
  if (s === 'warn') return 'crm-notif--warn';
  return 'crm-notif--info';
}

export function NotificationCenterPanel({
  open,
  onClose,
  rol,
}: {
  open: boolean;
  onClose: () => void;
  rol: UserRole | undefined;
}) {
  const { notifications, unreadCount, markRead, markAllRead } =
    useNotifications();

  if (!crmCapabilities.notifications.center(rol)) {
    return null;
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="crm-notif-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            className="crm-notif-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Centro de notificaciones"
            initial={{ x: 420, opacity: 0.95 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 420, opacity: 0.95 }}
            transition={{ duration: 0.26, ease: [0.4, 0, 0.2, 1] }}
          >
            <header className="crm-notif-panel__head">
              <div>
                <h2 className="crm-notif-panel__title">Alertas operativas</h2>
                <p className="crm-notif-panel__sub muted small">
                  Derivadas del filtro actual en Actividades (vencimientos y
                  atrasos).
                </p>
              </div>
              <div className="crm-notif-panel__actions">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => markAllRead()}
                  >
                    Marcar todas leídas
                  </button>
                )}
                <button
                  type="button"
                  className="crm-notif-panel__close"
                  onClick={onClose}
                  aria-label="Cerrar"
                >
                  ×
                </button>
              </div>
            </header>
            <div className="crm-notif-panel__body">
              {notifications.length === 0 && (
                <motion.p
                  className="crm-notif-empty"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  No hay alertas con los datos y filtros actuales.
                </motion.p>
              )}
              <ul className="crm-notif-list">
                <AnimatePresence initial={false}>
                  {notifications.map((n) => (
                    <motion.li
                      key={n.id}
                      layout
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className={`crm-notif-item ${severityClass(n.severity)}`}
                    >
                      <button
                        type="button"
                        className="crm-notif-item__main"
                        onClick={() => markRead(n.id)}
                      >
                        <span className="crm-notif-item__title">{n.title}</span>
                        <span className="crm-notif-item__body">{n.body}</span>
                        <span className="crm-notif-item__meta muted small">
                          {n.category}
                        </span>
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
