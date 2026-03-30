/** Códigos ISO 4217 habituales para cotización de proyectos/servicios */
export const MONEDAS_COTIZACION = [
  { code: 'MXN', label: 'MXN — Peso mexicano' },
  { code: 'USD', label: 'USD — Dólar estadounidense' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — Libra esterlina' },
  { code: 'CAD', label: 'CAD — Dólar canadiense' },
  { code: 'CHF', label: 'CHF — Franco suizo' },
  { code: 'JPY', label: 'JPY — Yen japonés' },
] as const;

export function normalizeCurrencyCode(c?: string | null): string {
  const u = (c || 'MXN').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(u) ? u : 'MXN';
}

export function formatCurrencyAmount(
  value: string | number | undefined,
  currency?: string | null,
): string {
  const n =
    typeof value === 'string' ? parseFloat(value) : Number(value ?? 0);
  if (!Number.isFinite(n)) {
    return '—';
  }
  const code = normalizeCurrencyCode(currency);
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: code === 'JPY' ? 0 : 2,
    }).format(n);
  } catch {
    return `${n.toLocaleString('es-MX', { maximumFractionDigits: 2 })} ${code}`;
  }
}
