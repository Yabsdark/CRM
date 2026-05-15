/** Nombre estable para versionar plantillas FED sin mutar filas históricas. */
export const FED_TEMPLATE_NOMBRE = 'Modelo FED (institucional)';

/**
 * 12 indicadores del Modelo FED (Focus, Engagement, Discipline).
 * textos de ayuda: fuente + interpretación en síntesis; no reproducen el PDF completo.
 */
export const FED_INSTITUTIONAL_CRITERIA_SEED: Array<{
  bloque: string;
  etiqueta: string;
  orden: number;
  peso: number;
  escalaMin: number;
  escalaMax: number;
  textoAyuda: string;
}> = [
  {
    bloque: 'Focus',
    etiqueta: 'Cumplimiento de entregables prioritarios',
    orden: 0,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: planeación mensual y entregables ejecutados. Se observa si cumplió entregables críticos en tiempo y forma. Alto desempeño = enfoque en lo que genera valor.',
  },
  {
    bloque: 'Focus',
    etiqueta: 'Atención a proyectos críticos',
    orden: 1,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: planeación anual del área y evidencia de ejecución. Protege proyectos estratégicos definidos como críticos.',
  },
  {
    bloque: 'Focus',
    etiqueta: 'Atención a clientes estratégicos',
    orden: 2,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: cartera estratégica y evidencia de atención. Cuida clientes clave conforme a la planeación.',
  },
  {
    bloque: 'Focus',
    etiqueta: 'Congruencia entre planeación y ejecución',
    orden: 3,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: cruce de planeación (p. ej. Notion) con ejecución en SGI. Las actividades ejecutadas deben alinearse a lo planeado.',
  },
  {
    bloque: 'Engagement',
    etiqueta: 'Cumplimiento de compromisos',
    orden: 4,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: planeación mensual y seguimiento de compromisos. Cumple lo acordado de forma verificable.',
  },
  {
    bloque: 'Engagement',
    etiqueta: 'Gestión de desviaciones',
    orden: 5,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: registro de incidencias y seguimiento. Comunica, gestiona y corrige desviaciones; no oculta problemas.',
  },
  {
    bloque: 'Engagement',
    etiqueta: 'Iniciativa profesional',
    orden: 6,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: registro de iniciativas o propuestas. Busca mejoras, soluciones o innovación alineadas a la Firma.',
  },
  {
    bloque: 'Engagement',
    etiqueta: 'Evaluación estructurada de líder y cliente',
    orden: 7,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: formatos estructurados de retroalimentación. Percepción profesional basada en criterios objetivos, no solo opinión.',
  },
  {
    bloque: 'Discipline',
    etiqueta: 'Cumplimiento normativo',
    orden: 8,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: RIT, políticas internas e incidencias administrativas. Cumplimiento de reglas y normativa aplicable.',
  },
  {
    bloque: 'Discipline',
    etiqueta: 'Uso correcto de sistemas',
    orden: 9,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: auditoría de sistemas (Notion, SGI, correo institucional). Documenta y registra correctamente.',
  },
  {
    bloque: 'Discipline',
    etiqueta: 'Cumplimiento de procesos',
    orden: 10,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: auditoría de procesos. Ejecuta conforme a metodologías y procesos autorizados.',
  },
  {
    bloque: 'Discipline',
    etiqueta: 'Calidad documental',
    orden: 11,
    peso: 100 / 12,
    escalaMin: 1,
    escalaMax: 5,
    textoAyuda:
      'Fuente: revisión técnica de entregables. Calidad que protege a la Firma frente a riesgo técnico y reputacional.',
  },
];
