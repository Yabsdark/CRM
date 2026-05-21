export type UserRole =
  | 'RESPONSABLE'
  | 'SUPERVISOR'
  | 'DIRECCION'
  | 'SUPERADMIN';

/** Etiqueta visible; no exponer el identificador interno SUPERADMIN. */
export function roleDisplayName(rol: UserRole): string {
  const m: Record<UserRole, string> = {
    RESPONSABLE: 'Responsable',
    SUPERVISOR: 'Supervisor',
    DIRECCION: 'Dirección',
    SUPERADMIN: 'Administración global',
  };
  return m[rol];
}

export function canSeeCosts(rol: UserRole | undefined) {
  return rol === 'DIRECCION' || rol === 'SUPERADMIN';
}

export function isSuperadmin(rol: UserRole | undefined) {
  return rol === 'SUPERADMIN';
}

export function navForRole(rol: UserRole | undefined) {
  const base = [
    { to: '/', label: 'Inicio' },
    { to: '/actividades', label: 'Actividades' },
    { to: '/conocimiento', label: 'Conocimiento' },
    { to: '/analitica', label: 'Analítica' },
    { to: '/crm/empresas', label: 'Empresas' },
  ];
  const admin: { to: string; label: string }[] = [];
  const users =
    rol === 'SUPERADMIN' || rol === 'DIRECCION'
      ? [{ to: '/admin/usuarios', label: 'Usuarios' }]
      : [];
  const operacion =
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN'
      ? [
          { to: '/operacion/aprobaciones', label: 'Aprobaciones' },
        ]
      : [];
  const talento = [
    { to: '/people/incidencias', label: 'Incidencias' },
    { to: '/people/ausencias', label: 'Ausencias' },
    { to: '/people/evaluaciones', label: 'Evaluaciones' },
  ];
  return [...base, ...operacion, ...talento, ...admin, ...users];
}
