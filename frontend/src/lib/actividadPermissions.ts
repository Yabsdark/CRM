import type { Actividad } from './api';
import type { UserRole } from './roles';

/** El usuario es responsable de la actividad (principal o co-responsable). */
export function userIsActivityResponsable(
  a: Actividad,
  userId: string | undefined,
): boolean {
  if (!userId) return false;
  if (a.responsablesIds?.length) {
    return a.responsablesIds.includes(userId);
  }
  return a.idResponsable === userId;
}

/** Supervisor, dirección o administración global. */
export function canEditActividadPadreComoGestor(
  rol: UserRole | undefined,
): boolean {
  return (
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN'
  );
}

/**
 * Edición de la tarjeta/actividad operativa: gestores siempre;
 * el responsable solo en subactividades (`idActividadPadre` definido) donde participa.
 */
export function canEditActividadOperativa(
  rol: UserRole | undefined,
  a: Actividad,
  userId: string | undefined,
): boolean {
  if (canEditActividadPadreComoGestor(rol)) return true;
  if (!a.idActividadPadre) return false;
  return rol === 'RESPONSABLE' && userIsActivityResponsable(a, userId);
}
