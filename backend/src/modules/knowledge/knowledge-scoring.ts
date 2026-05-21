export type KnowledgeScoreQuestion = {
  id: string;
  puntos?: number | null;
  respuestaCorrecta?: string | null;
};

export function calculateKnowledgeScore(
  preguntas: KnowledgeScoreQuestion[],
  respuestas: Record<string, string>,
) {
  const total = preguntas.reduce((sum, q) => sum + (q.puntos || 1), 0) || 1;
  const earned = preguntas.reduce((sum, q) => {
    const expected = q.respuestaCorrecta?.trim();
    if (!expected) return sum;
    const actual = respuestas[q.id]?.trim();
    return actual === expected ? sum + (q.puntos || 1) : sum;
  }, 0);
  return Math.round((earned / total) * 10000) / 100;
}

export function resolveKnowledgeLevel(puntaje: number) {
  if (puntaje >= 90) return 'AVANZADO';
  if (puntaje >= 80) return 'INTERMEDIO';
  return 'BASICO';
}
