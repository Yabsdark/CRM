import { motion } from 'motion/react';

/** Palomita esmeralda con entrada pop + trazo (uso junto a guardado inline). */
export function SaveCheckIcon() {
  return (
    <motion.span
      aria-hidden
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
      initial={{ scale: 0.35, opacity: 0 }}
      animate={{ scale: [0.35, 1.12, 1], opacity: 1 }}
      exit={{ scale: 0.75, opacity: 0 }}
      transition={{
        duration: 0.42,
        times: [0, 0.55, 1],
        ease: [0.34, 1.4, 0.64, 1],
      }}
    >
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="10" stroke="#10b981" strokeWidth="1.5" fill="rgba(16, 185, 129, 0.1)" />
        <motion.path
          d="M8 12.5l2.5 2.5L16 9"
          stroke="#059669"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1], delay: 0.08 }}
        />
      </svg>
    </motion.span>
  );
}
