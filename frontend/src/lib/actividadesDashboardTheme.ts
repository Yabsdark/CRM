const STORAGE_KEY = 'crm-actividades-light';

export const ACTIVIDADES_DASHBOARD_THEME_EVENT = 'crm-actividades-theme';

export function readActividadesDashboardLight(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_KEY) === '1';
}

export function toggleActividadesDashboardLight(): void {
  if (readActividadesDashboardLight()) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, '1');
  }
  window.dispatchEvent(new Event(ACTIVIDADES_DASHBOARD_THEME_EVENT));
}
