import { AnimatePresence, motion } from 'motion/react';
import type { Actividad } from '../../lib/api';
import type { UserRole } from '../../lib/roles';
import { CollaborationTimeline } from './CollaborationTimeline';

export function ActivityCollaborationDrawer({
  open,
  activity,
  rol,
  onClose,
}: {
  open: boolean;
  activity: Actividad | null;
  rol: UserRole | undefined;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && activity && (
        <>
          <motion.div
            key="backdrop"
            className="crm-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            key="panel"
            className="crm-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="crm-collab-drawer-title"
            initial={{ x: '100%', opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.9 }}
            transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
          >
            <span id="crm-collab-drawer-title" className="sr-only">
              Colaboración en actividad
            </span>
            <CollaborationTimeline
              activity={activity}
              rol={rol}
              onClose={onClose}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
