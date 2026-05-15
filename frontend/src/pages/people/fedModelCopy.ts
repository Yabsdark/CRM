/** Preguntas guía del modelo FED por rubro (documento institucional). */
export const FED_GUIDING_QUESTIONS: Record<string, string> = {
  Focus: '¿El colaborador ejecutó lo que debía ejecutar?',
  Engagement: '¿El colaborador se comportó como un profesional responsable?',
  Discipline: '¿El colaborador opera conforme a los estándares de Crowe?',
};

/** Texto corto para encabezados del formulario / tablas. */
export const FED_ABBREV_LEGEND =
  'F.E.D. = Focus (ejecución), Engagement (compromiso profesional), Discipline (estándares Crowe).';

const FED_BLOQUE_ORDER = ['Focus', 'Engagement', 'Discipline'] as const;

const FED_BLOQUE_SHORT: Record<string, string> = {
  Focus: 'F',
  Engagement: 'E',
  Discipline: 'D',
};

/** Ej.: "F 72 · E 80 · D 65" para una fila de tabla. */
export function formatFedPorBloqueCompact(
  fed: Record<string, number> | null | undefined,
): string | null {
  if (!fed) return null;
  const parts: string[] = [];
  for (const k of FED_BLOQUE_ORDER) {
    const v = fed[k];
    if (v != null && !Number.isNaN(v)) {
      parts.push(`${FED_BLOQUE_SHORT[k] ?? k[0]} ${v}`);
    }
  }
  return parts.length ? parts.join(' · ') : null;
}

export function guidingQuestionForBloque(bloque: string): string | undefined {
  const b = bloque.trim();
  const key = Object.keys(FED_GUIDING_QUESTIONS).find(
    (k) => k.toLowerCase() === b.toLowerCase(),
  );
  return key ? FED_GUIDING_QUESTIONS[key] : undefined;
}
