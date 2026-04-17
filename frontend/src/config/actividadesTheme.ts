import type { CSSProperties } from 'react';

/**
 * Paleta del panel Actividades (tabla, cabecera, filtros).
 * Modifica estos valores para cambiar marca / contraste sin buscar colores en todo el código.
 */
const dark = {
  pageBg: 'transparent',
  /** Cabecera “Panel operativo / Actividades” */
  headerBorder: 'rgba(148, 163, 184, 0.22)',
  headerGradFrom: 'rgba(12, 26, 58, 0.72)',
  headerGradVia: 'rgba(11, 20, 48, 0.82)',
  headerGradTo: 'rgba(6, 14, 34, 0.82)',
  headerShadow: '0 18px 54px rgba(2, 6, 23, 0.5)',
  headerRing: 'rgba(30, 41, 59, 0.5)',
  kicker: 'rgba(103, 232, 249, 0.78)',
  title: '#f8fafc',
  subtitle: 'rgba(203, 213, 225, 0.82)',
  toggleBorder: 'rgba(148, 163, 184, 0.45)',
  toggleBg: 'rgba(2, 6, 23, 0.45)',
  toggleText: '#e2e8f0',
  toggleHoverBorder: 'rgba(251, 191, 36, 0.45)',
  toggleHoverText: '#fef3c7',
  primaryCtaBorder: 'rgba(34, 211, 238, 0.35)',
  primaryCtaGradFrom: 'rgba(6, 182, 212, 0.25)',
  primaryCtaGradTo: 'rgba(20, 184, 166, 0.25)',
  primaryCtaText: '#ecfeff',
  primaryCtaShadow: '0 10px 30px rgba(34, 211, 238, 0.22)',
  primaryCtaRing: 'rgba(6, 182, 212, 0.35)',
  /** Contenedor tabla (vista shell) */
  tableShellBg: 'linear-gradient(165deg, #141824 0%, #10131c 100%)',
  tableShellBorder: 'rgba(148, 163, 184, 0.14)',
  tableWrapBg: 'rgba(15, 23, 42, 0.45)',
  tableWrapBorder: 'rgba(148, 163, 184, 0.18)',
  /** Panel filtros */
  filtersBorder: 'rgba(51, 65, 85, 0.55)',
  filtersBg: 'linear-gradient(145deg, rgba(10, 20, 47, 0.88) 0%, rgba(5, 12, 31, 0.92) 100%)',
  filtersShadow: '0 14px 42px rgba(2, 6, 23, 0.45)',
  filtersRing: 'rgba(30, 41, 59, 0.5)',
  filtersInputBorder: 'rgba(51, 65, 85, 0.6)',
  filtersInputBg: 'rgba(2, 6, 23, 0.72)',
  filtersInputText: '#e2e8f0',
  filtersLabel: '#64748b',
} as const;

/**
 * Modo claro (guía de lectura / accesibilidad):
 * - Fondo página: gris neutro muy claro; cabecera y filtros: superficie blanca + sombra suave.
 * - Texto principal #333 / secundario #757575 (evita negro puro).
 * - Acento teal-700+ para texto pequeño sobre blanco (≈4.5:1); CTA con texto claro sobre gradiente marca.
 * - Tabla: mismo bloque oscuro que en dark para legibilidad de datos.
 */
const light = {
  pageBg: '#f8f9fa',
  /** Tarjeta cabecera: blanco con elevación suave */
  headerBorder: 'rgba(211, 201, 201, 0.87)',
  headerGradFrom: '#ffffff',
  headerGradVia: '#ffffff',
  headerGradTo: '#fafafa',
  headerShadow: '0 1px 2px rgba(247, 233, 233, 0.75), 0 4px 16px rgba(221, 212, 212, 0.72)',
  headerRing: 'rgba(185, 182, 182, 0.74)',
  /** Teal-800: acento sobre blanco, apto texto pequeño WCAG AA */
  kicker: '#115e59',
  title: '#333333',
  subtitle: '#757575',
  toggleBorder: 'rgba(202, 196, 196, 0.93)',
  toggleBg: '#ffffff',
  toggleText: '#333333',
  toggleHoverBorder: 'rgba(13, 148, 136, 0.45)',
  toggleHoverText: '#115e59',
  primaryCtaBorder: 'rgba(13, 148, 136, 0.35)',
  primaryCtaGradFrom: '#0d9488',
  primaryCtaGradTo: '#0f766e',
  primaryCtaText: '#ffffff',
  primaryCtaShadow: '0 2px 8px rgba(41, 255, 237, 0.25), 0 4px 14px rgba(15, 118, 110, 0.15)',
  primaryCtaRing: 'rgba(180, 211, 209, 0.87)',
  tableShellBg: 'rgba(149, 245, 237, 0.25)',
  tableShellBorder: 'rgba(180, 211, 209, 0.87)',
  tableWrapBg: 'rgba(158, 223, 218, 0.25)',
  tableWrapBorder: 'rgba(180, 211, 209, 0.87)',
  /** Panel filtros: misma lógica “card” blanca */
  filtersBorder: 'rgba(203, 203, 203, 0.77)',
  filtersBg: 'linear-gradient(180deg, #ffffff 0%, #fafafa 100%)',
  filtersShadow: '0 1px 2px rgba(207, 201, 201, 0.84), 0 6px 20px rgba(244, 241, 241, 0.76)',
  filtersRing: 'rgba(211, 203, 203, 0.87)',
  filtersInputBorder: 'rgba(201, 195, 195, 0.84)',
  filtersInputBg: '#ffffff',
  filtersInputText: '#212121',
  filtersLabel: '#757575',
} as const;

export type ActividadesDashboardThemeMode = 'dark' | 'light';

export const actividadesDashboardPalette = { dark, light } as const;

/**
 * Variables CSS inyectadas en la raíz de la página Actividades.
 * Los estilos en `index.css` leen `var(--act-*)` con estos nombres.
 */
export function getActividadesPageCssVariables(
  mode: ActividadesDashboardThemeMode,
): CSSProperties {
  const t = mode === 'light' ? light : dark;
  return {
    '--act-page-bg': t.pageBg,
    '--act-h-border': t.headerBorder,
    '--act-h-from': t.headerGradFrom,
    '--act-h-via': t.headerGradVia,
    '--act-h-to': t.headerGradTo,
    '--act-h-shadow': t.headerShadow,
    '--act-h-ring': t.headerRing,
    '--act-kicker': t.kicker,
    '--act-title': t.title,
    '--act-sub': t.subtitle,
    '--act-toggle-border': t.toggleBorder,
    '--act-toggle-bg': t.toggleBg,
    '--act-toggle-text': t.toggleText,
    '--act-toggle-hover-border': t.toggleHoverBorder,
    '--act-toggle-hover-text': t.toggleHoverText,
    '--act-cta-border': t.primaryCtaBorder,
    '--act-cta-from': t.primaryCtaGradFrom,
    '--act-cta-to': t.primaryCtaGradTo,
    '--act-cta-text': t.primaryCtaText,
    '--act-cta-shadow': t.primaryCtaShadow,
    '--act-cta-ring': t.primaryCtaRing,
    '--act-table-shell-bg': t.tableShellBg,
    '--act-table-shell-border': t.tableShellBorder,
    '--act-table-wrap-bg': t.tableWrapBg,
    '--act-table-wrap-border': t.tableWrapBorder,
    '--act-filters-border': t.filtersBorder,
    '--act-filters-bg': t.filtersBg,
    '--act-filters-shadow': t.filtersShadow,
    '--act-filters-ring': t.filtersRing,
    '--act-filters-input-border': t.filtersInputBorder,
    '--act-filters-input-bg': t.filtersInputBg,
    '--act-filters-input-text': t.filtersInputText,
    '--act-filters-label': t.filtersLabel,
  } as CSSProperties;
}
