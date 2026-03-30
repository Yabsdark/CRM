import { roleDisplayName, type UserRole } from '../lib/roles';

const estilosColores: Record<string, { bg: string; fg: string }> = {
  PENDIENTE: { bg: '#ede9fe', fg: '#5b21b6' },
  EN_PROGRESO: { bg: '#dbeafe', fg: '#1d4ed8' },
  LISTO_REVISAR_A: { bg: '#fef3c7', fg: '#b45309' },
  LISTO_REVISAR_B: { bg: '#ffedd5', fg: '#c2410c' },
  COMPLETADA: { bg: '#d1fae5', fg: '#047857' },
  DADA_BAJA: { bg: '#f3f4f6', fg: '#6b7280' },
};

export function StatusBadge({ estado }: { estado: string }) {
  const s = estilosColores[estado] ?? { bg: '#f3f4f6', fg: '#374151' };
  return (
    <span
      style={{
        background: s.bg,
        color: s.fg,
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {estado.replace(/_/g, ' ')}
    </span>
  );
}

export function RoleBadge({ rol }: { rol: UserRole }) {
  const map: Record<UserRole, string> = {
    RESPONSABLE: '#0ea5e9',
    SUPERVISOR: '#8b5cf6',
    DIRECCION: '#059669',
    SUPERADMIN: '#64748b',
  };
  return (
    <span
      style={{
        color: map[rol],
        fontWeight: 600,
        fontSize: '0.85rem',
      }}
    >
      {roleDisplayName(rol)}
    </span>
  );
}
