/**
 * Criterios KPI genéricos hasta recibir el documento oficial de la organización.
 * Periodicidad: definida por `EvaluationCycle` (fechas de ciclo); la plantilla es versionable.
 * Escala: por criterio (`escalaMin` / `escalaMax`); por defecto 1–5 Likert.
 */
export const DEFAULT_KPI_CRITERIA_SEED = [
  {
    bloque: 'Desempeño',
    etiqueta: 'Calidad y exactitud del trabajo entregado',
    peso: 34,
    orden: 0,
    escalaMin: 1,
    escalaMax: 5,
  },
  {
    bloque: 'Desempeño',
    etiqueta: 'Cumplimiento de plazos y prioridades acordadas',
    peso: 33,
    orden: 1,
    escalaMin: 1,
    escalaMax: 5,
  },
  {
    bloque: 'Conducta',
    etiqueta: 'Colaboración, comunicación y actitud profesional',
    peso: 33,
    orden: 2,
    escalaMin: 1,
    escalaMax: 5,
  },
] as const;
