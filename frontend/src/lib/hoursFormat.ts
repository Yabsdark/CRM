/**
 * Formato de duración en horas como H:MM (p. ej. 1:45 para 1,75 h).
 * Los decimales del API se interpretan como fracción de hora.
 */
export function formatDecimalHoursAsHM(dec: number): string {
  if (!Number.isFinite(dec) || dec < 0) return '0:00';
  const totalMinutes = Math.round(dec * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Acepta "2:45", "0:30", "12:05", espacios opcionales.
 * También horas enteras "3" y decimales "1,75" / "1.75" por compatibilidad.
 */
export function parseHoursInputToDecimal(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;

  const hm = /^(\d+)\s*:\s*(\d{1,2})\s*$/.exec(s);
  if (hm) {
    const hh = parseInt(hm[1], 10);
    const mm = parseInt(hm[2], 10);
    if (mm > 59) return null;
    return round2(hh + mm / 60);
  }

  if (/^\d+$/.test(s)) {
    const hh = parseInt(s, 10);
    return round2(hh);
  }

  const dec = parseFloat(s.replace(',', '.'));
  if (Number.isFinite(dec) && dec >= 0) return round2(dec);

  return null;
}
