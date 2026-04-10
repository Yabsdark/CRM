import { es } from 'date-fns/locale';
import { motion } from 'motion/react';
import { DayPicker } from 'react-day-picker';
import { createPortal } from 'react-dom';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import 'react-day-picker/style.css';

type Props = {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  selected: Date | undefined;
  onSelect: (d: Date) => void;
  onClose: () => void;
};

export function ActDatePopover({
  open,
  anchorRef,
  selected,
  onSelect,
  onClose,
}: Props) {
  const popRef = useRef<HTMLDivElement>(null);
  const popDomId = useId();
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const r = anchorRef.current.getBoundingClientRect();
    const w = 280;
    const left = Math.min(r.left, window.innerWidth - w - 12);
    const top = r.bottom + 6;
    setPos({ top, left: Math.max(8, left) });
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, anchorRef]);

  if (!open || !pos) return null;

  return createPortal(
    <motion.div
      id={popDomId}
      role="dialog"
      aria-modal="true"
      aria-label="Elegir fecha"
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        zIndex: 10060,
      }}
      initial={{ opacity: 0, scale: 0.95, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -4 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
    >
      <div ref={popRef} className="act-date-popover-shell">
        <DayPicker
          mode="single"
          selected={selected}
          locale={es}
          weekStartsOn={1}
          onSelect={(d) => {
            if (d) {
              onSelect(d);
              onClose();
            }
          }}
          classNames={{
            root: 'act-rdp',
            months: 'act-rdp-months',
            month: 'act-rdp-month',
            month_caption: 'act-rdp-caption',
            nav: 'act-rdp-nav',
            button_previous: 'act-rdp-nav-btn',
            button_next: 'act-rdp-nav-btn',
            weekdays: 'act-rdp-weekdays',
            weekday: 'act-rdp-weekday',
            week: 'act-rdp-week',
            day: 'act-rdp-day',
            day_button: 'act-rdp-day-btn',
            selected: 'act-rdp-selected',
            today: 'act-rdp-today',
            outside: 'act-rdp-outside',
            disabled: 'act-rdp-disabled',
          }}
        />
      </div>
    </motion.div>,
    document.body,
  );
}
