import { motion } from 'motion/react';
import { useTheme } from '../context/ThemeContext';

/** Icon-only toggle; mirrors NotificationBell sizing via `.crm-theme-toggle`. Icon = tema actual (sol claro, luna oscuro). */
export function ThemeToggleButton() {
  const { resolvedTheme, setPreference } = useTheme();
  const light = resolvedTheme === 'light';

  return (
    <motion.button
      type="button"
      className="crm-theme-toggle"
      aria-label={light ? 'Activar tema oscuro' : 'Activar tema claro'}
      aria-pressed={light}
      title={light ? 'Tema claro (pulsar para oscuro)' : 'Tema oscuro (pulsar para claro)'}
      onClick={() => setPreference(light ? 'dark' : 'light')}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.15 }}
    >
      <span className="crm-theme-toggle__icon" aria-hidden>
        {light ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
        )}
      </span>
    </motion.button>
  );
}
