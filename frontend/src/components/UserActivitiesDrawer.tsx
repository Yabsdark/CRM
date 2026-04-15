import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo } from 'react';
import { apiFetch, type Actividad, type PublicUser } from '../lib/api';
import { formatDecimalHoursAsHM } from '../lib/hoursFormat';

type Props = {
  user: PublicUser | null;
  open: boolean;
  onClose: () => void;
};

function activityInvolvesUser(a: Actividad, userId: string): boolean {
  if (a.idResponsable === userId) return true;
  if (a.supervisorAsignador?.id === userId) return true;
  if (a.supervisorVista?.id === userId) return true;
  if (a.supervisorBVista?.id === userId) return true;
  return false;
}

function parseH(s: string | undefined): number {
  if (s == null || s === '') return 0;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

function formatMoneyMx(value: string | null | undefined): string {
  if (value == null || value === '') return '—';
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(n);
}

/** Fecha compacta p. ej. "14 abr" */
function formatShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d
    .toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'short',
    })
    .replace(/\.$/, '');
}

function personaLabel(p?: { nombre: string; apellido: string } | null): string {
  if (!p) return '—';
  return `${p.nombre} ${p.apellido}`.trim() || '—';
}

function initials(p?: { nombre: string; apellido: string } | null): string {
  if (!p) return '?';
  const a = (p.nombre[0] ?? '').toUpperCase();
  const b = (p.apellido[0] ?? '').toUpperCase();
  return `${a}${b}` || '?';
}

function IconCalendar({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="user-activities-inline-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function IconClock({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="user-activities-inline-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function IconUsers({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="user-activities-inline-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function estadoBadge(estado: string): { label: string; bg: string; color: string } {
  const m: Record<string, { label: string; bg: string; color: string }> = {
    PENDIENTE: { label: 'Pendiente', bg: '#f3f4f6', color: '#4b5563' },
    EN_PROGRESO: { label: 'En progreso', bg: '#dbeafe', color: '#1d4ed8' },
    LISTO_REVISAR_A: { label: 'Revisión A', bg: '#ffedd5', color: '#c2410c' },
    LISTO_REVISAR_B: { label: 'Revisión B', bg: '#ffedd5', color: '#c2410c' },
    COMPLETADA: { label: 'Completada', bg: '#dcfce7', color: '#166534' },
    DADA_BAJA: { label: 'Baja', bg: '#fee2e2', color: '#991b1b' },
  };
  return (
    m[estado] ?? {
      label: estado,
      bg: '#f3f4f6',
      color: '#374151',
    }
  );
}

function isOverdue(a: Actividad): boolean {
  const deadline = a.revisionHasta ?? a.revisionDesde;
  if (!deadline) return false;
  if (a.estado === 'COMPLETADA' || a.estado === 'DADA_BAJA') return false;
  const end = new Date(deadline);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return end < today;
}

export function UserActivitiesDrawer({ user, open, onClose }: Props) {
  const { data: allActs = [], isLoading } = useQuery({
    queryKey: ['activities', 'audit-drawer', user?.id],
    queryFn: () => apiFetch<Actividad[]>('/activities'),
    enabled: open && !!user?.id,
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    if (!user) return [];
    const rows = allActs.filter((a) => activityInvolvesUser(a, user.id));
    return rows.sort(
      (a, b) =>
        new Date(b.inicioPlaneado).getTime() -
        new Date(a.inicioPlaneado).getTime(),
    );
  }, [allActs, user]);

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  const stats = useMemo(() => {
    const activas = filtered.filter((a) => a.activo);
    const tareasActivas = activas.length;

    let horasPlaneadasMes = 0;
    for (const a of activas) {
      const d = new Date(a.inicioPlaneado);
      if (d.getFullYear() === y && d.getMonth() === m) {
        horasPlaneadasMes += parseH(a.duracionEstimadaHoras);
      }
    }

    let sumRatio = 0;
    let nRatio = 0;
    for (const a of activas) {
      const plan = parseH(a.duracionEstimadaHoras);
      const reg = a.horasRegistradas ?? 0;
      if (plan > 0) {
        sumRatio += Math.min(100, (reg / plan) * 100);
        nRatio += 1;
      }
    }
    const cargaPct = nRatio ? Math.round(sumRatio / nRatio) : 0;
    let cargaLabel = 'Baja';
    if (cargaPct >= 66) cargaLabel = 'Alta';
    else if (cargaPct >= 33) cargaLabel = 'Media';

    return {
      tareasActivas,
      horasPlaneadasMes: Math.round(horasPlaneadasMes * 10) / 10,
      cargaLabel,
      cargaPct,
    };
  }, [filtered, y, m]);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onKey]);

  const displayName = user
    ? `${user.nombre} ${user.apellido}`.trim()
    : '';

  return createPortal(
    <AnimatePresence>
      {open && user && (
        <>
          <motion.button
            key="user-act-backdrop"
            type="button"
            className="user-activities-drawer-backdrop"
            aria-label="Cerrar panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.aside
            key="user-act-panel"
            className="user-activities-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-act-drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          >
            <header className="user-activities-drawer-header">
              <div className="user-activities-drawer-header-text">
                <h2 id="user-act-drawer-title" className="user-activities-drawer-title">
                  Actividades de {displayName}
                </h2>
                <p className="user-activities-drawer-sub">
                  Procesos, asignaciones y control de horas
                </p>
              </div>
              <button
                type="button"
                className="user-activities-drawer-close"
                onClick={onClose}
                aria-label="Cerrar"
              >
                ×
              </button>
            </header>

            <div className="user-activities-drawer-body">
              <div className="user-activities-mini-kpis">
                <div className="user-activities-mini-card">
                  <span className="user-activities-mini-label">Tareas activas</span>
                  <strong className="user-activities-mini-value">
                    {isLoading ? '…' : stats.tareasActivas}
                  </strong>
                </div>
                <div className="user-activities-mini-card">
                  <span className="user-activities-mini-label">
                    Horas planeadas (mes)
                  </span>
                  <strong className="user-activities-mini-value">
                    {isLoading ? '…' : `${stats.horasPlaneadasMes}h`}
                  </strong>
                </div>
                <div className="user-activities-mini-card">
                  <span className="user-activities-mini-label">Carga de trabajo</span>
                  <strong className="user-activities-mini-value">
                    {isLoading ? '…' : `${stats.cargaLabel} (${stats.cargaPct}%)`}
                  </strong>
                </div>
              </div>

              <div className="user-activities-list-wrap">
                <h3 className="user-activities-section-title">Actividades</h3>
                {isLoading && (
                  <p className="user-activities-muted">Cargando…</p>
                )}
                {!isLoading && filtered.length === 0 && (
                  <p className="user-activities-muted">
                    No hay actividades vinculadas a este usuario.
                  </p>
                )}
                {!isLoading &&
                  filtered.map((a) => {
                    const eb = estadoBadge(a.estado);
                    const sup =
                      a.supervisorVista ??
                      a.supervisorAsignador ??
                      a.supervisorBVista;
                    const overdue = isOverdue(a);
                    const plan = parseH(a.duracionEstimadaHoras);
                    const reg = a.horasRegistradas ?? 0;
                    const clientLine = [
                      a.empresa?.razonSocial,
                      a.proyecto?.nombreProyecto,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    const deadlineIso = a.revisionHasta ?? a.revisionDesde;
                    const startShort = formatShort(a.inicioPlaneado);
                    const endShort = deadlineIso ? formatShort(deadlineIso) : null;
                    let fillPct = 0;
                    let fillColor = '#10b981';
                    if (plan > 0) {
                      fillPct = Math.min(100, (reg / plan) * 100);
                      fillColor = reg <= plan ? '#10b981' : '#dc2626';
                    } else if (reg > 0) {
                      fillPct = 100;
                      fillColor = '#dc2626';
                    }
                    const cotizado = formatMoneyMx(a.costoEstimado);
                    return (
                      <article
                        key={a.id}
                        className="user-activities-card user-activities-card--dense"
                      >
                        <div className="user-activities-card-head">
                          <div className="user-activities-card-head-main">
                            <h4 className="user-activities-card-title">{a.titulo}</h4>
                            {clientLine ? (
                              <p className="user-activities-card-client">{clientLine}</p>
                            ) : null}
                          </div>
                          <span
                            className="user-activities-estado-badge user-activities-estado-badge--sm"
                            style={{ background: eb.bg, color: eb.color }}
                          >
                            {eb.label}
                          </span>
                        </div>
                        <div className="user-activities-card-grid">
                          <div className="user-activities-card-col user-activities-card-col--dates">
                            <div className="user-activities-col-label">
                              <IconCalendar size={13} />
                              <span>Fechas</span>
                            </div>
                            <p
                              className={`user-activities-dates-compact ${overdue ? 'user-activities-dates-compact--late' : ''}`}
                            >
                              <span>{startShort}</span>
                              <span className="user-activities-dates-arrow">→</span>
                              {endShort ? (
                                <span
                                  className={
                                    overdue
                                      ? 'user-activities-date-end--late'
                                      : undefined
                                  }
                                >
                                  {endShort}
                                </span>
                              ) : (
                                <span className="user-activities-date-missing">—</span>
                              )}
                            </p>
                            {overdue ? (
                              <p className="user-activities-late-hint">Se atrasó</p>
                            ) : null}
                          </div>
                          <div className="user-activities-card-col user-activities-card-col--team">
                            <div className="user-activities-col-label">
                              <IconUsers size={13} />
                              <span>Equipo</span>
                            </div>
                            <div className="user-activities-team-row">
                              {a.responsable ? (
                                <span className="user-activities-person-chip">
                                  <span className="user-activities-mini-avatar">
                                    {initials(a.responsable)}
                                  </span>
                                  <span className="user-activities-person-name">
                                    {personaLabel(a.responsable)}
                                  </span>
                                </span>
                              ) : (
                                <span className="user-activities-dash">—</span>
                              )}
                            </div>
                            <div className="user-activities-team-row user-activities-team-row--sup">
                              <span className="user-activities-team-sublabel">Sup.</span>
                              {sup ? (
                                <span className="user-activities-person-chip">
                                  <span className="user-activities-mini-avatar user-activities-mini-avatar--muted">
                                    {initials(sup)}
                                  </span>
                                  <span className="user-activities-person-name">
                                    {personaLabel(sup)}
                                  </span>
                                </span>
                              ) : (
                                <span className="user-activities-dash">—</span>
                              )}
                            </div>
                          </div>
                          <div className="user-activities-card-col user-activities-card-col--hours">
                            <div className="user-activities-col-label">
                              <IconClock size={13} />
                              <span>Horas</span>
                            </div>
                            <div className="user-activities-hours-block">
                              <div className="user-activities-hours-labels">
                                <span className="user-activities-hours-reg">
                                  {formatDecimalHoursAsHM(reg)}h
                                </span>
                                <span className="user-activities-hours-sep">/</span>
                                <span className="user-activities-hours-plan">
                                  {formatDecimalHoursAsHM(plan)}h
                                </span>
                              </div>
                              <div className="user-activities-progress-track">
                                <div
                                  className="user-activities-progress-fill"
                                  style={{
                                    width: `${fillPct}%`,
                                    backgroundColor: fillColor,
                                  }}
                                />
                              </div>
                              <p className="user-activities-cotizado-inline">
                                {cotizado !== '—' ? cotizado : 'Sin cotizar'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
