export type UserRole =
  | 'RESPONSABLE'
  | 'SUPERVISOR'
  | 'DIRECCION'
  | 'SUPERADMIN';

export function isAdministration(rol: UserRole | undefined) {
  return rol === 'SUPERADMIN';
}

export function canManageUsers(rol: UserRole | undefined) {
  return rol === 'SUPERADMIN' || rol === 'DIRECCION';
}

export function canAccessOperationalManagement(rol: UserRole | undefined) {
  return rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN';
}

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
  return isAdministration(rol);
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
  const users = canManageUsers(rol) ? [{ to: '/admin/usuarios', label: 'Usuarios' }] : [];
  const operacion = canAccessOperationalManagement(rol)
    ? [{ to: '/operacion/aprobaciones', label: 'Aprobaciones' }]
    : [];
  const security = isAdministration(rol)
    ? [{ to: '/admin/seguridad', label: 'Administración' }]
    : [];
  const talento = [
    { to: '/people/incidencias', label: 'Incidencias' },
    { to: '/people/ausencias', label: 'Ausencias' },
    { to: '/people/evaluaciones', label: 'Evaluaciones' },
  ];
  return [...base, ...operacion, ...talento, ...admin, ...users, ...security];
}
