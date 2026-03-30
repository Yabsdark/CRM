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
    { to: '/crm/empresas', label: 'Empresas' },
    { to: '/erp/proyectos', label: 'Proyectos' },
  ];
  const admin =
    rol === 'SUPERADMIN' || rol === 'DIRECCION'
      ? [{ to: '/admin/equipo', label: 'Equipo supervisor' }]
      : [];
  const users = rol === 'SUPERADMIN' ? [{ to: '/admin/usuarios', label: 'Usuarios' }] : [];
  return [...base, ...admin, ...users];
}
