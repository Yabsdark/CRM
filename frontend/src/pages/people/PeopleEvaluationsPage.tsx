import { motion } from 'motion/react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  apiFetch,
  type EvaluationAssignmentDto,
  type EvaluationCriterionDto,
  type EvaluationSummaryDto,
  type PublicUser,
} from '../../lib/api';
import {
  FED_ABBREV_LEGEND,
  formatFedPorBloqueCompact,
  guidingQuestionForBloque,
} from './fedModelCopy';

const qkAsEv = (incluirBajas: boolean) =>
  ['people', 'eval', 'as-evaluator', incluirBajas] as const;
const qkAsEe = (incluirBajas: boolean) =>
  ['people', 'eval', 'as-evaluatee', incluirBajas] as const;

function invalidateAllAssignmentLists(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: qkAsEv(true) });
  void qc.invalidateQueries({ queryKey: qkAsEv(false) });
  void qc.invalidateQueries({ queryKey: qkAsEe(true) });
  void qc.invalidateQueries({ queryKey: qkAsEe(false) });
}

function fmtMesCompetencia(periodoMes: string): string {
  try {
    const [y, m] = periodoMes.slice(0, 10).split('-');
    if (!y || !m) return periodoMes;
    const d = new Date(Number(y), Number(m) - 1, 1);
    return d.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  } catch {
    return periodoMes;
  }
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function monthInputDefault(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function iniciales(
  nombre?: string | null,
  apellido?: string | null,
): string {
  const n = (nombre?.trim()?.[0] ?? '').toUpperCase();
  const a = (apellido?.trim()?.[0] ?? '').toUpperCase();
  const s = `${n}${a}`;
  return s || '?';
}

function IconCalendar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M8 2v3M16 2v3M3.5 9.5h17M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconUser() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 21a8 8 0 10-16 0M12 11a4 4 0 100-8 4 4 0 000 8z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconPencil() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L8 18l-4 1 1-4L16.5 3.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UserEvalCell({
  nombre,
  apellido,
}: {
  nombre?: string | null;
  apellido?: string | null;
}) {
  const label = [nombre, apellido].filter(Boolean).join(' ') || '—';
  return (
    <div className="people-eval-dash__user-cell">
      <div className="people-eval-dash__avatar" aria-hidden>
        {iniciales(nombre, apellido)}
      </div>
      <span className="people-eval-dash__user-name" title={label}>
        {label}
      </span>
    </div>
  );
}

function EvalEstadoBadge({ a }: { a: EvaluationAssignmentDto }) {
  if (!a.activo) {
    return (
      <span className="people-eval-dash__estado people-eval-dash__estado--closed">
        Archivada
      </span>
    );
  }
  if (a.estado === 'SENT') {
    return (
      <span className="people-eval-dash__estado people-eval-dash__estado--sent">
        <IconCheck /> ENVIADO
      </span>
    );
  }
  if (a.estado === 'DRAFT') {
    return (
      <span className="people-eval-dash__estado people-eval-dash__estado--draft">
        Borrador
      </span>
    );
  }
  return (
    <span className="people-eval-dash__estado people-eval-dash__estado--closed">
      {a.estado}
    </span>
  );
}

function EvaluacionesRecibidasEmpty() {
  return (
    <div className="people-eval-dash__empty" role="status">
      <svg width="128" height="96" viewBox="0 0 128 96" aria-hidden>
        <rect
          x="24"
          y="28"
          width="80"
          height="52"
          rx="10"
          fill="#e2e8f0"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />
        <path
          d="M40 28V22a4 4 0 014-4h30a4 4 0 014 4v6"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="64" cy="52" r="14" fill="#f8fafc" stroke="#0d9488" strokeWidth="2" />
        <text
          x="64"
          y="58"
          textAnchor="middle"
          fontSize="18"
          fontWeight="700"
          fill="#0d9488"
        >
          ?
        </text>
      </svg>
      <h4>¡Aún no hay evaluaciones para ti!</h4>
      <p>Nadie te ha evaluado todavía en este listado.</p>
    </div>
  );
}

function FedCalificacionCell({ a }: { a: EvaluationAssignmentDto }) {
  if (a.estado === 'DRAFT' && a.indiceFed100 == null) {
    return <span className="muted small">Borrador</span>;
  }
  if (a.indiceFed100 == null) {
    return <span className="muted small">—</span>;
  }
  const sub = formatFedPorBloqueCompact(a.fedPorBloque ?? undefined);
  return (
    <div>
      <span className="people-eval-dash__fed-main">{a.indiceFed100}</span>
      <span className="people-eval-dash__fed-sub">{sub ?? '\u00a0'}</span>
    </div>
  );
}

export function PeopleEvaluationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isSuperAdmin = user?.rol === 'SUPERADMIN';
  const isEvaluatorRole =
    user?.rol === 'SUPERVISOR' ||
    user?.rol === 'DIRECCION' ||
    user?.rol === 'SUPERADMIN';

  const [evaluateeId, setEvaluateeId] = useState('');
  const [heroPeriodoMonth, setHeroPeriodoMonth] = useState(monthInputDefault);
  const [incluirBajas, setIncluirBajas] = useState(false);

  const [wizardId, setWizardId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [resumenId, setResumenId] = useState<string | null>(null);

  const asEvQ = useQuery({
    queryKey: qkAsEv(incluirBajas),
    queryFn: () =>
      apiFetch<EvaluationAssignmentDto[]>(
        `/people/evaluations/assignments/as-evaluator${
          incluirBajas ? '?incluirBajas=true' : ''
        }`,
      ),
    enabled: isEvaluatorRole,
  });

  const asEeQ = useQuery({
    queryKey: qkAsEe(incluirBajas),
    queryFn: () =>
      apiFetch<EvaluationAssignmentDto[]>(
        `/people/evaluations/assignments/as-evaluatee${
          incluirBajas ? '?incluirBajas=true' : ''
        }`,
      ),
  });

  const usersQ = useQuery({
    queryKey: ['users', 'eval'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: isEvaluatorRole,
  });

  const teamIdsQ = useQuery({
    queryKey: ['team-mis-responsables', user?.id],
    queryFn: () => apiFetch<{ ids: string[] }>('/team/mis-responsables'),
    enabled: !!user?.id && user?.rol === 'SUPERVISOR',
    staleTime: 60_000,
  });

  const wizardQ = useQuery({
    queryKey: ['people', 'eval', 'assignment', wizardId],
    queryFn: () =>
      apiFetch<EvaluationAssignmentDto>(
        `/people/evaluations/assignments/${wizardId}`,
      ),
    enabled: !!wizardId,
  });

  const resumenQ = useQuery({
    queryKey: ['people', 'eval', 'summary', resumenId],
    queryFn: () =>
      apiFetch<EvaluationSummaryDto>(
        `/people/evaluations/assignments/${resumenId}/summary`,
      ),
    enabled: !!resumenId,
  });

  const critOrder = useMemo(() => {
    const list = wizardQ.data?.criteriosPlantilla ?? [];
    return [...list].sort((a, b) => a.orden - b.orden);
  }, [wizardQ.data?.criteriosPlantilla]);

  useEffect(() => {
    if (!wizardQ.data) return;
    const init: Record<string, number> = {};
    for (const c of wizardQ.data.criteriosPlantilla ?? []) {
      const r = wizardQ.data.respuestas?.find((x) => x.criterio?.id === c.id);
      init[c.id] = r?.score ?? c.escalaMin;
    }
    setScores(init);
  }, [wizardQ.data?.id, wizardQ.data?.estado, wizardQ.data?.respuestas]);

  const assignMut = useMutation({
    mutationFn: () =>
      apiFetch<EvaluationAssignmentDto>(
        '/people/evaluations/assignments',
        {
          method: 'POST',
          body: JSON.stringify({
            idEvaluado: evaluateeId,
            periodoMes: `${heroPeriodoMonth}-01`,
          }),
        },
      ),
    onSuccess: (data) => {
      invalidateAllAssignmentLists(qc);
      setEvaluateeId('');
      setWizardId(data.id);
      setStep(0);
    },
  });

  const saveDraftMut = useMutation({
    mutationFn: (items: { idCriterio: string; score: number }[]) =>
      apiFetch<EvaluationAssignmentDto>(
        `/people/evaluations/assignments/${wizardId}/responses`,
        {
          method: 'PATCH',
          body: JSON.stringify({ items }),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['people', 'eval', 'assignment', wizardId],
      });
      invalidateAllAssignmentLists(qc);
    },
  });

  const submitMut = useMutation({
    mutationFn: () =>
      apiFetch<EvaluationAssignmentDto>(
        `/people/evaluations/assignments/${wizardId}/submit`,
        { method: 'POST' },
      ),
    onSuccess: () => {
      invalidateAllAssignmentLists(qc);
      setWizardId(null);
      setStep(0);
    },
  });

  const bajaMut = useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo?: string }) =>
      apiFetch<EvaluationAssignmentDto>(
        `/people/evaluations/assignments/${id}/baja`,
        {
          method: 'PATCH',
          body: JSON.stringify({ motivoBaja: motivo ?? null }),
        },
      ),
    onSuccess: () => {
      invalidateAllAssignmentLists(qc);
    },
  });

  const responsables = useMemo(() => {
    const rows = usersQ.data ?? [];
    if (user?.rol === 'SUPERVISOR') {
      const allowed = new Set(teamIdsQ.data?.ids ?? []);
      return rows.filter(
        (u) =>
          u.rol === 'RESPONSABLE' && u.activo && allowed.has(u.id),
      );
    }
    return rows.filter((u) => u.activo && u.id !== user?.id);
  }, [usersQ.data, user?.rol, user?.id, teamIdsQ.data?.ids]);

  useEffect(() => {
    if (!evaluateeId || user?.rol !== 'SUPERVISOR') return;
    if (!responsables.some((u) => u.id === evaluateeId)) {
      setEvaluateeId('');
    }
  }, [evaluateeId, user?.rol, responsables]);

  const supervisorTeamEmpty =
    user?.rol === 'SUPERVISOR' &&
    !teamIdsQ.isLoading &&
    !teamIdsQ.isFetching &&
    (teamIdsQ.data?.ids?.length ?? 0) === 0;

  const supervisorLinkedButNoActiveResponsables =
    user?.rol === 'SUPERVISOR' &&
    !teamIdsQ.isLoading &&
    !usersQ.isPending &&
    (teamIdsQ.data?.ids?.length ?? 0) > 0 &&
    responsables.length === 0;

  const currentCrit: EvaluationCriterionDto | undefined = critOrder[step];

  const openWizard = (id: string) => {
    setWizardId(id);
    setStep(0);
  };

  const wizardData = wizardQ.data;
  const canEditSent =
    wizardData?.estado === 'SENT' &&
    (user?.id === wizardData.idEvaluador ||
      user?.rol === 'DIRECCION' ||
      user?.rol === 'SUPERADMIN');
  const wizardEditable =
    wizardData &&
    (wizardData.estado === 'DRAFT' || (wizardData.estado === 'SENT' && canEditSent));

  const canOpenWizardRow = (a: EvaluationAssignmentDto) => {
    if (a.estado === 'DRAFT') return true;
    if (a.estado === 'SENT') {
      return (
        user?.id === a.idEvaluador ||
        user?.rol === 'DIRECCION' ||
        user?.rol === 'SUPERADMIN'
      );
    }
    return false;
  };

  return (
    <div className="people-eval-dash">
      <header className="people-eval-dash__hero">
        <h1>Evaluaciones mensuales</h1>
        <p>
          Cada mes contestas los <strong>12 indicadores del modelo FED</strong> (los
          mismos criterios y pesos en servidor). El <strong>índice 0–100</strong> y el
          desglose <strong>F · E · D</strong> aparecen al tener la evaluación completa
          (borrador: sin calificación hasta enviar).
        </p>
      </header>
          {isEvaluatorRole && (
            <section className="people-eval-dash__card">
              <h2 className="h3" style={{ marginTop: 0 }}>
                Nueva evaluación (mes)
              </h2>
              <div className="people-eval-dash__new-row">
                <div className="people-eval-dash__field">
                  <span className="people-eval-dash__field-label">Mes a evaluar</span>
                  <div className="people-eval-dash__input-wrap">
                    <IconCalendar />
                    <input
                      className="input"
                      type="month"
                      value={heroPeriodoMonth}
                      onChange={(e) => setHeroPeriodoMonth(e.target.value)}
                      aria-label="Mes a evaluar"
                    />
                  </div>
                </div>
                <div className="people-eval-dash__field" style={{ flex: '2 1 260px' }}>
                  <span className="people-eval-dash__field-label">
                    Persona evaluada
                  </span>
                  <div className="people-eval-dash__input-wrap">
                    <IconUser />
                    <select
                      className="input"
                      value={evaluateeId}
                      onChange={(e) => setEvaluateeId(e.target.value)}
                      disabled={
                        user?.rol === 'SUPERVISOR' &&
                        (teamIdsQ.isLoading || usersQ.isPending)
                      }
                      aria-label="Persona evaluada"
                    >
                      <option value="">— Elige persona —</option>
                      {responsables.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nombre} {u.apellido} ({u.rol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="people-eval-dash__cta"
                  disabled={!evaluateeId || assignMut.isPending}
                  onClick={() => assignMut.mutate()}
                >
                  <span aria-hidden>+</span>{' '}
                  {assignMut.isPending ? 'Abriendo…' : 'Abrir formulario'}
                </button>
              </div>
              <p className="people-eval-dash__help">
                No hay que crear plantillas ni ciclos: el sistema usa el modelo FED
                fijo. Elige el mes y a quién evalúas; se abrirá el formulario de 12
                preguntas FED.
              </p>
              {usersQ.isError && (
                <p className="muted small" style={{ color: 'var(--danger, #c00)' }}>
                  No se pudo cargar el listado de usuarios. Revisa la conexión o que el
                  servidor esté en marcha.
                </p>
              )}
              {supervisorTeamEmpty && (
                <p className="muted small" style={{ marginTop: 8 }}>
                  No tienes <strong>responsables vinculados</strong> a tu cuenta como
                  supervisor. En la app solo puedes evaluar a quien Dirección o
                  administración haya enlazado contigo (mismo criterio que en
                  actividades). Pide que configuren tu equipo en administración de
                  usuarios / vínculos de equipo.
                </p>
              )}
              {supervisorLinkedButNoActiveResponsables && (
                <p className="muted small" style={{ marginTop: 8 }}>
                  Tienes vínculos de equipo, pero no hay{' '}
                  <strong>responsables activos</strong> entre ellos en el catálogo de
                  usuarios. Revisa que los enlaces apunten a cuentas con rol
                  Responsable y estado activo.
                </p>
              )}
            </section>
          )}

          {isSuperAdmin && (
            <label
              className="people-eval-dash__card"
              style={{
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <input
                type="checkbox"
                checked={incluirBajas}
                onChange={(e) => setIncluirBajas(e.target.checked)}
              />
              <span className="small">
                Incluir asignaciones archivadas (baja lógica) en mis listas
              </span>
            </label>
          )}

      {wizardId && wizardQ.data && wizardEditable && (
        <motion.div
          className="people-eval-dash__card"
          style={{ marginTop: 16 }}
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <h3 className="h3">
            {wizardQ.data.estado === 'SENT'
              ? 'Corrección de evaluación'
              : 'Formulario de evaluación'}
          </h3>
          <p className="muted small" style={{ marginBottom: 8 }}>
            <strong>Contexto:</strong>{' '}
            {wizardQ.data.evaluado
              ? `${wizardQ.data.evaluado.nombre} ${wizardQ.data.evaluado.apellido}`
              : wizardQ.data.idEvaluado}{' '}
            · Mes:{' '}
            {fmtMesCompetencia(wizardQ.data.periodoMes)}
          </p>
          <p className="muted small" style={{ marginBottom: 8 }}>
            {FED_ABBREV_LEGEND}
          </p>
          {wizardQ.data.indiceFed100 != null && (
            <p className="small" style={{ marginBottom: 12 }}>
              <strong>Índice FED (0–100):</strong> {wizardQ.data.indiceFed100}
              {formatFedPorBloqueCompact(wizardQ.data.fedPorBloque ?? undefined) ? (
                <>
                  {' '}
                  ·{' '}
                  {formatFedPorBloqueCompact(wizardQ.data.fedPorBloque ?? undefined)}
                </>
              ) : null}
            </p>
          )}
          {currentCrit ? (
            <>
              <p className="muted small">
                Paso {step + 1} de {critOrder.length} · {currentCrit.bloque}
              </p>
              {guidingQuestionForBloque(currentCrit.bloque) ? (
                <p className="small" style={{ fontStyle: 'italic', marginTop: 4 }}>
                  {guidingQuestionForBloque(currentCrit.bloque)}
                </p>
              ) : null}
              <p style={{ marginTop: 8 }}>{currentCrit.etiqueta}</p>
              {currentCrit.textoAyuda?.trim() ? (
                <p className="muted small" style={{ marginTop: 6 }}>
                  {currentCrit.textoAyuda}
                </p>
              ) : null}
              <p className="muted small" style={{ marginTop: 8 }}>
                Escala {currentCrit.escalaMin} – {currentCrit.escalaMax}
              </p>
              {(() => {
                const min = currentCrit.escalaMin;
                const max = currentCrit.escalaMax;
                const scVal = scores[currentCrit.id] ?? min;
                const marks = Array.from(
                  { length: max - min + 1 },
                  (_, i) => min + i,
                );
                return (
                  <div style={{ marginTop: 10 }}>
                    <div
                      aria-live="polite"
                      style={{
                        fontSize: '1.85rem',
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        lineHeight: 1.1,
                      }}
                    >
                      {scVal}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginTop: 10,
                        alignItems: 'center',
                      }}
                    >
                      {marks.map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={v === scVal ? 'btn-primary' : 'btn-ghost'}
                          style={{
                            minWidth: 44,
                            padding: '8px 12px',
                            fontWeight: 600,
                            fontSize: '0.95rem',
                          }}
                          onClick={() =>
                            setScores((s) => ({
                              ...s,
                              [currentCrit.id]: v,
                            }))
                          }
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      aria-valuetext={`${scVal}`}
                      min={min}
                      max={max}
                      step={1}
                      value={scVal}
                      onChange={(e) =>
                        setScores((s) => ({
                          ...s,
                          [currentCrit.id]: Number(e.target.value),
                        }))
                      }
                      style={{
                        width: '100%',
                        maxWidth: 420,
                        marginTop: 14,
                        display: 'block',
                      }}
                    />
                    <div
                      className="muted small"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        maxWidth: 420,
                        marginTop: 4,
                        userSelect: 'none',
                      }}
                    >
                      {marks.map((v) => (
                        <span key={v}>{v}</span>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {step > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setStep((x) => x - 1)}
                  >
                    Atrás
                  </button>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    const idC = currentCrit.id;
                    const sc = scores[idC] ?? currentCrit.escalaMin;
                    void saveDraftMut.mutateAsync([{ idCriterio: idC, score: sc }]);
                    if (step < critOrder.length - 1) setStep((x) => x + 1);
                  }}
                >
                  {wizardQ.data.estado === 'SENT'
                    ? step < critOrder.length - 1
                      ? 'Guardar y siguiente'
                      : 'Guardar este rubro'
                    : step < critOrder.length - 1
                      ? 'Siguiente'
                      : 'Guardar último'}
                </button>
                {wizardQ.data.estado === 'SENT' && step === critOrder.length - 1 && (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={saveDraftMut.isPending}
                    onClick={async () => {
                      const items = critOrder.map((c) => ({
                        idCriterio: c.id,
                        score: scores[c.id] ?? c.escalaMin,
                      }));
                      await saveDraftMut.mutateAsync(items);
                      invalidateAllAssignmentLists(qc);
                    }}
                  >
                    Guardar todas las correcciones
                  </button>
                )}
                {wizardQ.data.estado === 'DRAFT' && step === critOrder.length - 1 && (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={submitMut.isPending}
                    onClick={async () => {
                      const items = critOrder.map((c) => ({
                        idCriterio: c.id,
                        score: scores[c.id] ?? c.escalaMin,
                      }));
                      await saveDraftMut.mutateAsync(items);
                      await submitMut.mutateAsync();
                    }}
                  >
                    Enviar evaluación
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="muted">Cargando criterios…</p>
          )}
          <button
            type="button"
            className="btn-ghost"
            style={{ marginTop: 12 }}
            onClick={() => {
              setWizardId(null);
              setStep(0);
            }}
          >
            Cerrar formulario
          </button>
        </motion.div>
      )}

      {wizardId && wizardQ.data && !wizardEditable && (
        <div className="people-eval-dash__card" style={{ marginTop: 16 }}>
          <p>Esta evaluación no admite edición en este estado.</p>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setWizardId(null)}
          >
            Cerrar
          </button>
        </div>
      )}

          {isEvaluatorRole && (
            <section className="people-eval-dash__card">
              <h3 className="h3" style={{ marginTop: 0 }}>
                Tabla: evaluaciones que registré
              </h3>
              <div className="people-eval-dash__table-wrap">
                <table className="people-eval-dash__table">
                  <thead>
                    <tr>
                      <th>Evaluado</th>
                      <th>Mes</th>
                      <th>Estado</th>
                      <th>Índice FED</th>
                      <th>Fecha eval.</th>
                      <th>Última edición</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(asEvQ.data ?? []).map((a) => (
                      <tr key={a.id}>
                        <td>
                          <UserEvalCell
                            nombre={a.evaluado?.nombre}
                            apellido={a.evaluado?.apellido}
                          />
                        </td>
                        <td>{fmtMesCompetencia(a.periodoMes)}</td>
                        <td>
                          <EvalEstadoBadge a={a} />
                        </td>
                        <td>
                          <FedCalificacionCell a={a} />
                        </td>
                        <td>{fmtDateTime(a.fechaEvaluacion)}</td>
                        <td>{fmtDateTime(a.respuestasModificadasAt)}</td>
                        <td>
                          {canOpenWizardRow(a) && (
                            <button
                              type="button"
                              className="people-eval-dash__btn-corregir"
                              onClick={() => openWizard(a.id)}
                            >
                              <IconPencil />
                              {a.estado === 'DRAFT' ? 'Continuar' : 'Corregir'}
                            </button>
                          )}
                          {isSuperAdmin && a.activo && (
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{
                                fontSize: '0.82rem',
                                marginLeft: 6,
                                color: '#c62828',
                              }}
                              disabled={bajaMut.isPending}
                              onClick={() => {
                                const motivo = window.prompt(
                                  'Motivo de baja (opcional)',
                                );
                                if (motivo === null) return;
                                bajaMut.mutate({
                                  id: a.id,
                                  motivo: motivo || undefined,
                                });
                              }}
                            >
                              Archivar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {asEvQ.isError && (
                <p className="small" style={{ color: '#c62828', marginTop: 8 }}>
                  {(asEvQ.error as Error).message}
                </p>
              )}
              {(asEvQ.data ?? []).length === 0 && !asEvQ.isLoading && (
                <p className="muted small" style={{ marginTop: 8 }}>
                  Sin filas. Crea una evaluación arriba.
                </p>
              )}
            </section>
          )}

          <section className="people-eval-dash__card">
            <h3 className="h3" style={{ marginTop: 0 }}>
              Tabla: evaluaciones que me hicieron
            </h3>
            {asEeQ.isLoading ? (
              <p className="muted small">Cargando…</p>
            ) : (asEeQ.data ?? []).length > 0 ? (
              <div className="people-eval-dash__table-wrap">
                <table className="people-eval-dash__table">
                  <thead>
                    <tr>
                      <th>Evaluador</th>
                      <th>Mes</th>
                      <th>Estado</th>
                      <th>Índice FED</th>
                      <th>Fecha eval.</th>
                      <th>Última edición</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(asEeQ.data ?? []).map((a) => (
                      <tr key={a.id}>
                        <td>
                          <UserEvalCell
                            nombre={a.evaluador?.nombre}
                            apellido={a.evaluador?.apellido}
                          />
                        </td>
                        <td>{fmtMesCompetencia(a.periodoMes)}</td>
                        <td>
                          <EvalEstadoBadge a={a} />
                        </td>
                        <td>
                          <FedCalificacionCell a={a} />
                        </td>
                        <td>{fmtDateTime(a.fechaEvaluacion)}</td>
                        <td>{fmtDateTime(a.respuestasModificadasAt)}</td>
                        <td>
                          {a.estado !== 'DRAFT' && (
                            <button
                              type="button"
                              className="people-eval-dash__btn-ver"
                              onClick={() => setResumenId(a.id)}
                            >
                              Ver
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EvaluacionesRecibidasEmpty />
            )}
            {asEeQ.isError && (
              <p className="small" style={{ color: '#c62828', marginTop: 8 }}>
                {(asEeQ.error as Error).message}
              </p>
            )}
          </section>

          {resumenId && (
              <div
                className="people-eval-dash__card"
                style={{ marginTop: 16 }}
                role="region"
                aria-label="Resumen de evaluación"
              >
                <h4 className="h3">Resumen de evaluación</h4>
                {resumenQ.isLoading && <p className="muted">Cargando…</p>}
                {resumenQ.isError && (
                  <p style={{ color: '#c62828' }}>
                    {(resumenQ.error as Error).message}
                  </p>
                )}
                {resumenQ.data && (
                  <>
                    <p>
                      <strong>Índice FED (0–100):</strong> {resumenQ.data.indice100}
                    </p>
                    {resumenQ.data.porBloque &&
                      formatFedPorBloqueCompact(resumenQ.data.porBloque) && (
                        <p className="muted small" style={{ marginTop: 4 }}>
                          Desglose F · E · D:{' '}
                          {formatFedPorBloqueCompact(resumenQ.data.porBloque)}
                        </p>
                      )}
                    <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                      {resumenQ.data.items.map((it, i) => (
                        <li key={i} style={{ marginBottom: 8 }}>
                          <strong>{it.etiqueta}</strong> ({it.bloque}) — puntaje{' '}
                          {it.score}
                          {it.textoAyuda?.trim() ? (
                            <div className="muted small" style={{ marginTop: 4 }}>
                              {it.textoAyuda}
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ marginTop: 12 }}
                  onClick={() => setResumenId(null)}
                >
                  Cerrar resumen
                </button>
              </div>
          )}

    </div>
  );
}
