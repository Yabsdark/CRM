import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  apiFetch,
  type AdminSecuritySummary,
  type BackupJob,
  type RestoreJob,
  type SecurityAuditEvent,
} from '../../lib/api';

function fmtDateTime(value: string | null | undefined) {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function actorLabel(
  actor:
    | {
        nombre: string;
        apellido: string;
      }
    | null
    | undefined,
) {
  if (!actor) return 'Sistema';
  return `${actor.nombre} ${actor.apellido}`.trim();
}

export function AdminSecurityPage() {
  const qc = useQueryClient();
  const [backupKind, setBackupKind] = useState<'FULL' | 'INCREMENTAL'>('FULL');
  const [restoreTarget, setRestoreTarget] = useState('');
  const [confirmationText, setConfirmationText] = useState('');

  const { data: summary } = useQuery({
    queryKey: ['admin-security', 'summary'],
    queryFn: () => apiFetch<AdminSecuritySummary>('/admin-security/summary'),
    staleTime: 20_000,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['admin-security', 'events'],
    queryFn: () => apiFetch<SecurityAuditEvent[]>('/admin-security/events?limit=50'),
    staleTime: 20_000,
  });

  const { data: backups = [] } = useQuery({
    queryKey: ['admin-security', 'backups'],
    queryFn: () => apiFetch<BackupJob[]>('/admin-security/backups?limit=30'),
    staleTime: 20_000,
  });

  const { data: restores = [] } = useQuery({
    queryKey: ['admin-security', 'restores'],
    queryFn: () => apiFetch<RestoreJob[]>('/admin-security/restores?limit=30'),
    staleTime: 20_000,
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['admin-security'] });
  };

  const requestBackup = useMutation({
    mutationFn: () =>
      apiFetch<BackupJob>('/admin-security/backups', {
        method: 'POST',
        body: JSON.stringify({ kind: backupKind }),
      }),
    onSuccess: () => {
      refreshAll();
    },
  });

  const requestRestore = useMutation({
    mutationFn: () =>
      apiFetch<RestoreJob>('/admin-security/restores', {
        method: 'POST',
        body: JSON.stringify({
          targetReference: restoreTarget,
          confirmationText,
        }),
      }),
    onSuccess: () => {
      setRestoreTarget('');
      setConfirmationText('');
      refreshAll();
    },
  });

  const lastSecurityNote = useMemo(() => {
    if (!summary?.lastBackup && !summary?.lastRestore) {
      return 'Todavía no hay ejecuciones registradas.';
    }
    return 'La app registra solicitudes, ejecución y resultado para auditoría administrativa.';
  }, [summary]);

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-cyan-700">
          Administración
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Seguridad, backups y restauraciones
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Vista exclusiva para Administración global. Desde aquí puedes revisar
          auditoría, estado de backups y solicitudes de restore.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Eventos auditados
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary?.counts.auditEvents ?? 0}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Backups registrados
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary?.counts.backups ?? 0}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Restauraciones registradas
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary?.counts.restores ?? 0}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estado general
          </p>
          <p className="mt-2 text-sm font-medium text-slate-800">{lastSecurityNote}</p>
        </article>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Resumen de seguridad
          </h2>
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">Último backup</p>
              <p className="mt-1">
                {summary?.lastBackup
                  ? `${summary.lastBackup.status} · ${fmtDateTime(summary.lastBackup.createdAt)}`
                  : 'Sin registros'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">Último restore</p>
              <p className="mt-1">
                {summary?.lastRestore
                  ? `${summary.lastRestore.status} · ${fmtDateTime(summary.lastRestore.createdAt)}`
                  : 'Sin registros'}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p className="font-semibold">Nota operativa</p>
              <p className="mt-1">
                La restauración se registra y audita. La ejecución automática depende
                de la configuración del servidor.
              </p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Acciones administrativas
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <form
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                requestBackup.mutate();
              }}
            >
              <p className="text-sm font-semibold text-slate-900">
                Solicitar backup
              </p>
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tipo
              </label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={backupKind}
                onChange={(e) =>
                  setBackupKind(e.target.value as 'FULL' | 'INCREMENTAL')
                }
              >
                <option value="FULL">FULL</option>
                <option value="INCREMENTAL">INCREMENTAL</option>
              </select>
              <button
                className="mt-3 rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                disabled={requestBackup.isPending}
              >
                Registrar backup
              </button>
            </form>

            <form
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!restoreTarget.trim() || confirmationText !== 'RESTORE') return;
                requestRestore.mutate();
              }}
            >
              <p className="text-sm font-semibold text-slate-900">
                Solicitar restore
              </p>
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Referencia del backup
              </label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={restoreTarget}
                onChange={(e) => setRestoreTarget(e.target.value)}
                placeholder="backup-2026-05-25.sql.gz"
              />
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Confirmación
              </label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                placeholder="Escribe RESTORE"
              />
              <button
                className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 disabled:opacity-50"
                disabled={requestRestore.isPending}
              >
                Registrar restore
              </button>
            </form>
          </div>
        </article>
      </div>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Accesos y auditoría
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="border-b border-slate-200 py-2 pr-4">Fecha</th>
                <th className="border-b border-slate-200 py-2 pr-4">Categoría</th>
                <th className="border-b border-slate-200 py-2 pr-4">Acción</th>
                <th className="border-b border-slate-200 py-2 pr-4">Actor</th>
                <th className="border-b border-slate-200 py-2 pr-4">Severidad</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td className="border-b border-slate-100 py-2 pr-4">
                    {fmtDateTime(event.createdAt)}
                  </td>
                  <td className="border-b border-slate-100 py-2 pr-4">
                    {event.category}
                  </td>
                  <td className="border-b border-slate-100 py-2 pr-4">
                    {event.action}
                  </td>
                  <td className="border-b border-slate-100 py-2 pr-4">
                    {actorLabel(event.actorUser)}
                  </td>
                  <td className="border-b border-slate-100 py-2 pr-4">
                    {event.severity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Backups</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="border-b border-slate-200 py-2 pr-4">Fecha</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Tipo</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Estado</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Actor</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((job) => (
                  <tr key={job.id}>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {fmtDateTime(job.createdAt)}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">{job.kind}</td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {job.status}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {actorLabel(job.requestedByUser)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Restauraciones</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="border-b border-slate-200 py-2 pr-4">Fecha</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Referencia</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Estado</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Actor</th>
                </tr>
              </thead>
              <tbody>
                {restores.map((job) => (
                  <tr key={job.id}>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {fmtDateTime(job.createdAt)}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {job.targetReference}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {job.status}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {actorLabel(job.requestedByUser)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </section>
  );
}
