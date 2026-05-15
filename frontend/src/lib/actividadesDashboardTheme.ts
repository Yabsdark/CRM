/** Evento al cambiar el modo claro/oscuro del dashboard de actividades (localStorage + UI). */
export const ACTIVIDADES_DASHBOARD_THEME_EVENT = 'actividades-dashboard-theme';

const STORAGE_KEY = 'crm-actividades-dashboard-light';

export function readActividadesDashboardLight(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeActividadesDashboardLight(light: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, light ? 'true' : 'false');
  } catch {
    /* ignore quota / private mode */
  }
  window.dispatchEvent(new CustomEvent(ACTIVIDADES_DASHBOARD_THEME_EVENT));
}
