import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  apiFetch,
  type KnowledgeWarning,
  type ProjectBaseActivityBoard,
  type ProjectListSummary,
  type PublicUser,
} from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

function metricCard(label: string, value: string, hint: string) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </article>
  );
}

export function ProjectBaseActivitiesBoardPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const qc = useQueryClient();
  const [projectId, setProjectId] = useState(searchParams.get('projectId') ?? '');
  const [draftSubTitleByBase, setDraftSubTitleByBase] = useState<Record<string, string>>({});
  const [draftSubRespByBase, setDraftSubRespByBase] = useState<Record<string, string>>({});
  const [knowledgeWarnings, setKnowledgeWarnings] = useState<KnowledgeWarning[]>([]);

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', 'base-board', user?.id],
    queryFn: () => apiFetch<ProjectListSummary[]>('/projects/summary'),
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  const visibleProjects = useMemo(() => {
    if (!user) return [];
    if (user.rol === 'SUPERVISOR') {
      return projects.filter((p) => p.idSupervisorAsignado === user.id);
    }
    if (user.rol === 'DIRECCION' || user.rol === 'SUPERADMIN') {
      return projects;
    }
    return [];
  }, [projects, user]);

  const { data: users = [] } = useQuery({
    queryKey: ['users', user?.id, 'base-board'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  const responsables = useMemo(
    () => users.filter((u) => u.activo && u.rol === 'RESPONSABLE'),
    [users],
  );

  const { data: board, isLoading, isError, error } = useQuery({
    queryKey: ['projects', 'base-board', projectId],
    queryFn: () =>
      apiFetch<ProjectBaseActivityBoard>(
        `/projects/${encodeURIComponent(projectId)}/base-activities/board`,
      ),
    enabled: !!projectId,
    staleTime: 15_000,
  });

  const assignBase = useMutation({
    mutationFn: (payload: { baseActivityId: string; idResponsable: string }) =>
      apiFetch<{ knowledgeWarnings?: KnowledgeWarning[] }>(
        `/projects/${encodeURIComponent(projectId)}/base-activities/${encodeURIComponent(payload.baseActivityId)}/assign`,
        {
          method: 'POST',
          body: JSON.stringify({ idResponsable: payload.idResponsable }),
        },
      ),
    onSuccess: (result) => {
      setKnowledgeWarnings(result.knowledgeWarnings ?? []);
      qc.invalidateQueries({ queryKey: ['projects', 'base-board', projectId] });
    },
  });

  const createSubactivity = useMutation({
    mutationFn: (payload: {
      baseActivityId: string;
      titulo: string;
      idResponsable: string;
    }) =>
      apiFetch<{ knowledgeWarnings?: KnowledgeWarning[] }>(
        `/projects/${encodeURIComponent(projectId)}/base-activities/${encodeURIComponent(payload.baseActivityId)}/subactivities`,
        {
          method: 'POST',
          body: JSON.stringify({
            titulo: payload.titulo,
            idResponsable: payload.idResponsable,
          }),
        },
      ),
    onSuccess: (result, payload) => {
      setKnowledgeWarnings(result.knowledgeWarnings ?? []);
      qc.invalidateQueries({ queryKey: ['projects', 'base-board', projectId] });
      setDraftSubTitleByBase((prev) => ({ ...prev, [payload.baseActivityId]: '' }));
    },
  });

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Gestión de actividades base por proyecto
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Asigna responsables, crea subactividades operativas y monitorea estado/horas por actividad base.
        </p>
        <div className="mt-4 max-w-lg">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Proyecto
          </label>
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">Selecciona un proyecto…</option>
            {visibleProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombreProyecto}
              </option>
            ))}
          </select>
        </div>
      </header>

      {!projectId && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center text-sm text-slate-600">
          Elige un proyecto para gestionar su catálogo aprobado y subactividades.
        </div>
      )}

      {knowledgeWarnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">Advertencia de conocimiento</p>
              {knowledgeWarnings.map((warning) => (
                <p key={`${warning.type}-${warning.idUsuario ?? ''}`} className="mt-1">
                  {warning.message}
                </p>
              ))}
            </div>
            <button
              type="button"
              className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-amber-900"
              onClick={() => setKnowledgeWarnings([])}
            >
              Ocultar
            </button>
          </div>
        </div>
      )}

      {projectId && isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Cargando tablero…
        </div>
      )}

      {projectId && isError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {(error as Error).message}
        </div>
      )}

      {board && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {metricCard(
              'Actividades base',
              String(board.stats.totalBaseActivities),
              'Total configuradas en el proyecto',
            )}
            {metricCard(
              'Asignadas',
              String(board.stats.assignedBaseActivities),
              'Con responsable definido',
            )}
            {metricCard(
              'Subactividades',
              String(board.stats.totalSubactivities),
              'Total operativas creadas',
            )}
            {metricCard(
              'Completadas',
              String(board.stats.completedSubactivities),
              'Subactividades cerradas',
            )}
            {metricCard(
              'Horas registradas',
              `${board.stats.horasRegistradas.toFixed(2)}h`,
              'Acumulado en subactividades',
            )}
          </div>

          <div className="space-y-4">
            {board.items.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{item.nombre}</h2>
                    <p className="text-sm text-slate-600">
                      {item.descripcion || 'Sin descripción'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {item.subactivities.length} subactividades
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Responsable de actividad base
                    </span>
                    <select
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      value={item.idResponsable ?? ''}
                      onChange={(e) => {
                        const rid = e.target.value;
                        if (!rid) return;
                        assignBase.mutate({ baseActivityId: item.id, idResponsable: rid });
                      }}
                    >
                      <option value="">Sin asignar</option>
                      {responsables.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre} {r.apellido}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Crear subactividad
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        placeholder="Ej. Conciliaciones bancarias"
                        value={draftSubTitleByBase[item.id] ?? ''}
                        onChange={(e) =>
                          setDraftSubTitleByBase((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                      />
                      <select
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={draftSubRespByBase[item.id] ?? item.idResponsable ?? ''}
                        onChange={(e) =>
                          setDraftSubRespByBase((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">Responsable…</option>
                        {responsables.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.nombre} {r.apellido}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        disabled={
                          createSubactivity.isPending ||
                          !(draftSubTitleByBase[item.id] ?? '').trim() ||
                          !(draftSubRespByBase[item.id] ?? item.idResponsable ?? '')
                        }
                        onClick={() =>
                          createSubactivity.mutate({
                            baseActivityId: item.id,
                            titulo: (draftSubTitleByBase[item.id] ?? '').trim(),
                            idResponsable:
                              draftSubRespByBase[item.id] ?? item.idResponsable ?? '',
                          })
                        }
                      >
                        Crear
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[620px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-2 py-2">Subactividad</th>
                        <th className="px-2 py-2">Responsable</th>
                        <th className="px-2 py-2">Estado</th>
                        <th className="px-2 py-2 text-right">Horas</th>
                        <th className="px-2 py-2">Última actualización</th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.subactivities.length === 0 ? (
                        <tr>
                          <td className="px-2 py-4 text-slate-500" colSpan={5}>
                            Sin subactividades aún.
                          </td>
                        </tr>
                      ) : (
                        item.subactivities.map((s) => (
                          <tr key={s.id} className="border-b border-slate-100">
                            <td className="px-2 py-2 font-medium text-slate-800">{s.titulo}</td>
                            <td className="px-2 py-2 text-slate-600">
                              {s.responsable
                                ? `${s.responsable.nombre} ${s.responsable.apellido}`
                                : '—'}
                            </td>
                            <td className="px-2 py-2">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                {s.estado}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-700">
                              {s.horasRegistradas.toFixed(2)}h
                            </td>
                            <td className="px-2 py-2 text-slate-500">
                              {new Date(s.updatedAt).toLocaleDateString('es-MX')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
