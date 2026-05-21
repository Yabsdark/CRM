import { type FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import {
  apiFetch,
  type ActivityCatalogItem,
  type KnowledgeBundle,
  type UserSkill,
} from '../../lib/api';

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500';

function catalogLabel(item?: ActivityCatalogItem | null) {
  return item?.nombre ?? 'General';
}

function parseChecklistItems(raw: string) {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((texto, idx) => ({
      texto,
      obligatorio: true,
      orden: idx,
    }));
}

function parseQuestions(raw: string) {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const [pregunta, opcionesRaw, respuestaCorrecta, puntosRaw] = line
        .split('|')
        .map((part) => part.trim());
      return {
        pregunta,
        tipo: 'MULTIPLE_CHOICE',
        opciones: opcionesRaw
          ? opcionesRaw.split(',').map((opt) => opt.trim()).filter(Boolean)
          : [],
        respuestaCorrecta: respuestaCorrecta || null,
        puntos: Number(puntosRaw) > 0 ? Number(puntosRaw) : 1,
        orden: idx,
      };
    });
}

export function KnowledgePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canAdmin = user?.rol === 'DIRECCION' || user?.rol === 'SUPERADMIN';
  const canSeeSkills =
    user?.rol === 'SUPERVISOR' ||
    user?.rol === 'DIRECCION' ||
    user?.rol === 'SUPERADMIN';

  const [idCatalogoActividad, setIdCatalogoActividad] = useState('');
  const [articleTitle, setArticleTitle] = useState('');
  const [articleBody, setArticleBody] = useState('');
  const [checklistTitle, setChecklistTitle] = useState('');
  const [checklistItems, setChecklistItems] = useState('');
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [puntajeMinimo, setPuntajeMinimo] = useState(80);
  const [questionsRaw, setQuestionsRaw] = useState('');
  const [answers, setAnswers] = useState<Record<string, Record<string, string>>>({});

  const { data: catalog = [] } = useQuery({
    queryKey: ['projects', 'activity-catalog'],
    queryFn: () => apiFetch<ActivityCatalogItem[]>('/projects/catalog/activities'),
    enabled: !!user?.id,
    staleTime: 120_000,
  });

  const { data: bundle } = useQuery({
    queryKey: ['knowledge', 'bundles'],
    queryFn: () => apiFetch<KnowledgeBundle>('/knowledge/bundles'),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const { data: skills = [] } = useQuery({
    queryKey: ['knowledge', 'skills'],
    queryFn: () => apiFetch<UserSkill[]>('/knowledge/skills'),
    enabled: !!user?.id && canSeeSkills,
    staleTime: 30_000,
  });

  const selectedCatalog = useMemo(
    () => catalog.find((item) => item.id === idCatalogoActividad) ?? null,
    [catalog, idCatalogoActividad],
  );

  const createArticle = useMutation({
    mutationFn: () =>
      apiFetch('/knowledge/articles', {
        method: 'POST',
        body: JSON.stringify({
          idCatalogoActividad: idCatalogoActividad || null,
          titulo: articleTitle,
          contenido: articleBody,
        }),
      }),
    onSuccess: () => {
      setArticleTitle('');
      setArticleBody('');
      qc.invalidateQueries({ queryKey: ['knowledge', 'bundles'] });
    },
  });

  const createChecklist = useMutation({
    mutationFn: () =>
      apiFetch('/knowledge/checklists', {
        method: 'POST',
        body: JSON.stringify({
          idCatalogoActividad: idCatalogoActividad || null,
          titulo: checklistTitle,
          items: parseChecklistItems(checklistItems),
        }),
      }),
    onSuccess: () => {
      setChecklistTitle('');
      setChecklistItems('');
      qc.invalidateQueries({ queryKey: ['knowledge', 'bundles'] });
    },
  });

  const createAssessment = useMutation({
    mutationFn: () =>
      apiFetch('/knowledge/assessments', {
        method: 'POST',
        body: JSON.stringify({
          idCatalogoActividad: idCatalogoActividad || null,
          titulo: assessmentTitle,
          puntajeMinimo,
          preguntas: parseQuestions(questionsRaw),
        }),
      }),
    onSuccess: () => {
      setAssessmentTitle('');
      setQuestionsRaw('');
      qc.invalidateQueries({ queryKey: ['knowledge', 'bundles'] });
    },
  });

  const submitAttempt = useMutation({
    mutationFn: (payload: { idAssessment: string; respuestas: Record<string, string> }) =>
      apiFetch(`/knowledge/assessments/${encodeURIComponent(payload.idAssessment)}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ respuestas: payload.respuestas }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['knowledge', 'skills'] });
    },
  });

  const handleArticleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!articleTitle.trim() || !articleBody.trim()) return;
    createArticle.mutate();
  };

  const handleChecklistSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!checklistTitle.trim() || !parseChecklistItems(checklistItems).length) return;
    createChecklist.mutate();
  };

  const handleAssessmentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!assessmentTitle.trim() || !parseQuestions(questionsRaw).length) return;
    createAssessment.mutate();
  };

  const articles = bundle?.articles ?? [];
  const checklists = bundle?.checklists ?? [];
  const assessments = bundle?.assessments ?? [];

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-cyan-700">
          Conocimiento operativo
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          SOPs, checklists y evaluaciones por actividad
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Centraliza procedimientos por actividad base, define pasos operativos y
          evalúa conocimiento. Por ahora el control genera advertencias al
          supervisor, no bloqueos.
        </p>
      </header>

      {canAdmin && (
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Actividad base
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Todo lo que crees se asociará a esta actividad del catálogo.
            </p>
            <label className="mt-3 block">
              <span className={labelClass}>Catálogo</span>
              <select
                className={inputClass}
                value={idCatalogoActividad}
                onChange={(e) => setIdCatalogoActividad(e.target.value)}
              >
                <option value="">General / sin actividad</option>
                {catalog.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3 rounded-xl border border-cyan-100 bg-cyan-50 p-3 text-sm text-cyan-900">
              Selección actual: {catalogLabel(selectedCatalog)}
            </div>
          </article>

          <form
            onSubmit={handleArticleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Nuevo procedimiento
            </h2>
            <label className="mt-3 block">
              <span className={labelClass}>Título</span>
              <input
                className={inputClass}
                value={articleTitle}
                onChange={(e) => setArticleTitle(e.target.value)}
              />
            </label>
            <label className="mt-3 block">
              <span className={labelClass}>Contenido SOP</span>
              <textarea
                className={`${inputClass} min-h-28`}
                value={articleBody}
                onChange={(e) => setArticleBody(e.target.value)}
              />
            </label>
            <button
              className="mt-3 rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
              disabled={createArticle.isPending}
            >
              Guardar SOP
            </button>
          </form>

          <form
            onSubmit={handleChecklistSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Nuevo checklist
            </h2>
            <label className="mt-3 block">
              <span className={labelClass}>Título</span>
              <input
                className={inputClass}
                value={checklistTitle}
                onChange={(e) => setChecklistTitle(e.target.value)}
              />
            </label>
            <label className="mt-3 block">
              <span className={labelClass}>Pasos, uno por línea</span>
              <textarea
                className={`${inputClass} min-h-28`}
                value={checklistItems}
                onChange={(e) => setChecklistItems(e.target.value)}
                placeholder="Validar papeles de trabajo&#10;Confirmar saldos&#10;Subir evidencia"
              />
            </label>
            <button
              className="mt-3 rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
              disabled={createChecklist.isPending}
            >
              Guardar checklist
            </button>
          </form>
        </div>
      )}

      {canAdmin && (
        <form
          onSubmit={handleAssessmentSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Nueva evaluación de conocimiento
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-[1fr_10rem]">
            <label>
              <span className={labelClass}>Título</span>
              <input
                className={inputClass}
                value={assessmentTitle}
                onChange={(e) => setAssessmentTitle(e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Puntaje mínimo</span>
              <input
                className={inputClass}
                type="number"
                min={0}
                max={100}
                value={puntajeMinimo}
                onChange={(e) => setPuntajeMinimo(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="mt-3 block">
            <span className={labelClass}>Preguntas</span>
            <textarea
              className={`${inputClass} min-h-28`}
              value={questionsRaw}
              onChange={(e) => setQuestionsRaw(e.target.value)}
              placeholder="Pregunta|opción A,opción B|opción A|1"
            />
          </label>
          <p className="mt-1 text-xs text-slate-500">
            Formato por línea: pregunta | opciones separadas por coma |
            respuesta correcta | puntos.
          </p>
          <button
            className="mt-3 rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
            disabled={createAssessment.isPending}
          >
            Guardar evaluación
          </button>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Procedimientos</h2>
          <div className="mt-3 space-y-3">
            {articles.map((article) => (
              <div key={article.id} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{article.titulo}</p>
                <p className="text-xs text-slate-500">
                  {catalogLabel(article.catalogoActividad)} · v{article.version}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                  {article.contenido}
                </p>
              </div>
            ))}
            {!articles.length && (
              <p className="text-sm text-slate-500">Aún no hay procedimientos.</p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Checklists</h2>
          <div className="mt-3 space-y-3">
            {checklists.map((checklist) => (
              <div key={checklist.id} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{checklist.titulo}</p>
                <p className="text-xs text-slate-500">
                  {catalogLabel(checklist.catalogoActividad)}
                </p>
                <ul className="mt-2 space-y-1 text-sm text-slate-700">
                  {(checklist.items ?? [])
                    .slice()
                    .sort((a, b) => a.orden - b.orden)
                    .map((item) => (
                      <li key={item.id}>- {item.texto}</li>
                    ))}
                </ul>
              </div>
            ))}
            {!checklists.length && (
              <p className="text-sm text-slate-500">Aún no hay checklists.</p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Evaluaciones</h2>
          <div className="mt-3 space-y-3">
            {assessments.map((assessment) => (
              <div key={assessment.id} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{assessment.titulo}</p>
                <p className="text-xs text-slate-500">
                  {catalogLabel(assessment.catalogoActividad)} · mínimo{' '}
                  {assessment.puntajeMinimo}
                </p>
                <div className="mt-2 space-y-2">
                  {(assessment.preguntas ?? [])
                    .slice()
                    .sort((a, b) => a.orden - b.orden)
                    .map((q) => (
                      <label key={q.id} className="block text-sm text-slate-700">
                        <span className="font-medium">{q.pregunta}</span>
                        {q.opciones?.length ? (
                          <select
                            className={`${inputClass} mt-1`}
                            value={answers[assessment.id]?.[q.id] ?? ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [assessment.id]: {
                                  ...(prev[assessment.id] ?? {}),
                                  [q.id]: e.target.value,
                                },
                              }))
                            }
                          >
                            <option value="">Selecciona…</option>
                            {q.opciones.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            className={`${inputClass} mt-1`}
                            value={answers[assessment.id]?.[q.id] ?? ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [assessment.id]: {
                                  ...(prev[assessment.id] ?? {}),
                                  [q.id]: e.target.value,
                                },
                              }))
                            }
                          />
                        )}
                      </label>
                    ))}
                </div>
                <button
                  className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-50"
                  disabled={submitAttempt.isPending || !(assessment.preguntas ?? []).length}
                  onClick={() =>
                    submitAttempt.mutate({
                      idAssessment: assessment.id,
                      respuestas: answers[assessment.id] ?? {},
                    })
                  }
                >
                  Enviar respuestas
                </button>
              </div>
            ))}
            {!assessments.length && (
              <p className="text-sm text-slate-500">Aún no hay evaluaciones.</p>
            )}
          </div>
        </article>
      </div>

      {canSeeSkills && (
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Matriz de habilidades
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="border-b border-slate-200 py-2 pr-4">Usuario</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Actividad</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Nivel</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Puntaje</th>
                  <th className="border-b border-slate-200 py-2 pr-4">Estado</th>
                </tr>
              </thead>
              <tbody>
                {skills.map((skill) => (
                  <tr key={skill.id}>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {skill.usuario
                        ? `${skill.usuario.nombre} ${skill.usuario.apellido}`
                        : skill.idUsuario}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {skill.catalogoActividad?.nombre ?? skill.idCatalogoActividad}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {skill.nivel}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {skill.puntajeUltimo}
                    </td>
                    <td className="border-b border-slate-100 py-2 pr-4">
                      {skill.aprobado ? 'Aprobado' : 'Pendiente'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!skills.length && (
              <p className="mt-3 text-sm text-slate-500">
                Todavía no hay evaluaciones aprobadas.
              </p>
            )}
          </div>
        </article>
      )}
    </section>
  );
}
