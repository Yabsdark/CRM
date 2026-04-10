import { motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationsContext';
import { crmCapabilities } from '../../lib/crmCapabilities';
import { NotificationCenterPanel } from './NotificationCenterPanel';

export function NotificationBell() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [open, setOpen] = useState(false);
  const rol = user?.rol;

  if (!crmCapabilities.notifications.center(rol)) return null;

  return (
    <>
      <motion.button
        type="button"
        className="crm-notif-bell"
        aria-label="Notificaciones"
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.94 }}
        transition={{ duration: 0.15 }}
      >
        <span className="crm-notif-bell__icon" aria-hidden>
          🔔
        </span>
        {unreadCount > 0 && (
          <motion.span
            className="crm-notif-bell__badge"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </motion.span>
        )}
      </motion.button>
      <NotificationCenterPanel
        open={open}
        onClose={() => setOpen(false)}
        rol={rol}
      />
    </>
  );
}
