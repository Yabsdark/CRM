import { motion } from 'motion/react';
import { useState } from 'react';
import { FED_GUIDING_QUESTIONS } from './fedModelCopy';

type FedInstitutionalGuideProps = {
  /** Acordeón más discreto bajo la zona operativa. */
  compact?: boolean;
};

export function FedInstitutionalGuide({ compact = false }: FedInstitutionalGuideProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="crm-empty-card" style={{ marginBottom: compact ? 12 : 20 }}>
      <button
        type="button"
        className="btn-ghost"
        style={{ width: '100%', textAlign: 'left', fontWeight: 600 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? '▼' : '▶'}{' '}
        {compact
          ? 'Contexto FED / SIGD'
          : 'Marco institucional (SIGD + modelo FED)'}
      </button>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          transition={{ duration: 0.2 }}
          className="muted small"
          style={{ marginTop: 12, lineHeight: 1.55 }}
        >
          <p>
            El <strong>SIGD</strong> establece que la evaluación debe basarse en{' '}
            <strong>evidencia y planeación</strong>, no en percepciones aisladas:
            nadie se evalúa sobre objetivos que no estuvieron definidos y
            calendarizados.
          </p>
          <p style={{ marginTop: 8 }}>
            El <strong>modelo FED</strong> mide <strong>desempeño profesional</strong>{' '}
            (no “evaluar personas”) con tres rubros que se integran:
          </p>
          <table className="fed-guide-table" style={{ width: '100%', marginTop: 10, fontSize: '0.9em' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Rubro</th>
                <th style={{ textAlign: 'left' }}>Qué mide</th>
                <th style={{ textAlign: 'left' }}>Qué protege</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Focus</td>
                <td>Prioridades correctas</td>
                <td>Valor al cliente</td>
              </tr>
              <tr>
                <td>Engagement</td>
                <td>Compromiso profesional observable</td>
                <td>Reputación</td>
              </tr>
              <tr>
                <td>Discipline</td>
                <td>Forma correcta de operar</td>
                <td>Riesgo legal y técnico</td>
              </tr>
            </tbody>
          </table>
          <p style={{ marginTop: 10 }}>
            <strong>Preguntas guía por rubro:</strong>
          </p>
          <ul style={{ margin: '8px 0 0 18px' }}>
            {Object.entries(FED_GUIDING_QUESTIONS).map(([k, q]) => (
              <li key={k}>
                <strong>{k}:</strong> {q}
              </li>
            ))}
          </ul>
          <p className="muted" style={{ marginTop: 10 }}>
            Cada indicador en el wizard incluye una nota breve sobre fuentes de
            evidencia (planeación, SGI, normativa, etc.). Los textos completos
            siguen en los documentos institucionales aprobados por la Firma.
          </p>
        </motion.div>
      )}
    </section>
  );
}
