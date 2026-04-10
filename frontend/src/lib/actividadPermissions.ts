import type { Actividad } from './api';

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
