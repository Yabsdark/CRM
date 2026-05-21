import {
  calculateKnowledgeScore,
  resolveKnowledgeLevel,
} from './knowledge-scoring';

describe('knowledge scoring', () => {
  it('calcula puntaje ponderado con respuestas correctas', () => {
    const score = calculateKnowledgeScore(
      [
        { id: 'q1', puntos: 2, respuestaCorrecta: 'A' },
        { id: 'q2', puntos: 1, respuestaCorrecta: 'B' },
      ],
      { q1: 'A', q2: 'C' },
    );

    expect(score).toBe(66.67);
  });

  it('resuelve el nivel de habilidad desde el puntaje', () => {
    expect(resolveKnowledgeLevel(95)).toBe('AVANZADO');
    expect(resolveKnowledgeLevel(80)).toBe('INTERMEDIO');
    expect(resolveKnowledgeLevel(50)).toBe('BASICO');
  });
});
