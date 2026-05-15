import type {
  ActivitiesSortField,
  Company,
  ProjectListSummary,
  ProjectBaseActivity,
} from '../../../lib/api';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';

export type ActivitiesFiltersProps = {
  search: string;
  onSearchChange: (v: string) => void;
  empresaFilter: string;
  onEmpresaFilterChange: (v: string) => void;
  companies: Company[];
  estadoFilter: string;
  onEstadoFilterChange: (v: string) => void;
  estadoOptions: string[];
  proyectoSearch: string;
  onProyectoSearchChange: (v: string) => void;
  proyectoFilter: string;
  onProyectoFilterChange: (v: string) => void;
  projectOptions: ProjectListSummary[];
  actividadBaseFilter: string;
  onActividadBaseFilterChange: (v: string) => void;
  actividadBaseOptions: ProjectBaseActivity[];
  quickUrgency: '' | 'atrasadas' | 'criticas';
  onQuickUrgencyChange: (v: '' | 'atrasadas' | 'criticas') => void;
  urgencyCounts: { atrasadas: number; criticas: number; vence14: number };
  venceFilter: '' | 'pronto';
  onVenceFilterChange: (v: '' | 'pronto') => void;
  sortBy: ActivitiesSortField;
  onSortByChange: (v: ActivitiesSortField) => void;
  sortDir: 'asc' | 'desc';
  onSortDirChange: (v: 'asc' | 'desc') => void;
  agruparPorProyecto: boolean;
  onAgruparPorProyectoToggle: () => void;
  viewMode: 'board' | 'table' | 'flow';
  onViewModeChange: (v: 'board' | 'table' | 'flow') => void;
  onClearFilters: () => void;
  clearDisabled: boolean;
  /** Superficie clara del dashboard de actividades (inputs y contenedor). */
  surfaceLight?: boolean;
};

export function ActivitiesFilters({
  search,
  onSearchChange,
  empresaFilter,
  onEmpresaFilterChange,
  companies,
  estadoFilter,
  onEstadoFilterChange,
  estadoOptions,
  proyectoSearch,
  onProyectoSearchChange,
  proyectoFilter,
  onProyectoFilterChange,
  projectOptions,
  actividadBaseFilter,
  onActividadBaseFilterChange,
  actividadBaseOptions,
  quickUrgency,
  onQuickUrgencyChange,
  urgencyCounts,
  venceFilter,
  onVenceFilterChange,
  sortBy,
  onSortByChange,
  sortDir,
  onSortDirChange,
  agruparPorProyecto,
  onAgruparPorProyectoToggle,
  viewMode,
  onViewModeChange,
  onClearFilters,
  clearDisabled,
  surfaceLight = false,
}: ActivitiesFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const inputCls = surfaceLight
    ? 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-[12px] text-slate-900 shadow-sm transition placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20'
    : 'h-10 rounded-xl border border-slate-700/60 bg-slate-950/70 px-3 text-[12px] text-slate-200 ring-1 ring-slate-800/40 transition placeholder:text-slate-500 focus:border-cyan-500/45 focus:outline-none focus:ring-cyan-500/25';
  const chipBase =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition';
  const advancedFiltersCount = useMemo(() => {
    let count = 0;
    if (empresaFilter) count += 1;
    if (estadoFilter) count += 1;
    if (proyectoSearch.trim()) count += 1;
    if (proyectoFilter) count += 1;
    if (actividadBaseFilter) count += 1;
    if (sortBy !== 'vencimiento') count += 1;
    if (sortDir !== 'asc') count += 1;
    if (agruparPorProyecto) count += 1;
    return count;
  }, [
    actividadBaseFilter,
    agruparPorProyecto,
    empresaFilter,
    estadoFilter,
    proyectoFilter,
    proyectoSearch,
    sortBy,
    sortDir,
  ]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={
        surfaceLight
          ? 'act-activities-filters space-y-3 rounded-3xl border border-slate-200/95 bg-white p-4 shadow-[0_4px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/70 backdrop-blur-md'
          : 'act-activities-filters space-y-3 rounded-3xl border border-slate-800/70 bg-gradient-to-br from-[#0a142f]/80 to-[#050c1f]/85 p-4 shadow-[0_14px_42px_rgba(2,6,23,0.45)] ring-1 ring-slate-800/50 backdrop-blur-md'
      }
      role="search"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[280px] flex-1">
          <span
            className={
              surfaceLight
                ? 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500'
                : 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500'
            }
            aria-hidden
          >
            🔎
          </span>
          <input
            type="search"
            className={`${inputCls} w-full pl-9`}
            placeholder="Buscar por título, proyecto o empresa..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Buscar actividades"
          />
        </div>
        <button
          type="button"
          className={
            surfaceLight
              ? 'inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[12px] font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-white'
              : 'inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 text-[12px] font-semibold text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-100'
          }
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((v) => !v)}
        >
          <span aria-hidden>⚙️</span>
          Filtros avanzados
          {advancedFiltersCount > 0 && (
            <span
              className={
                surfaceLight
                  ? 'inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-700'
                  : 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-500/20 px-1.5 text-[10px] text-cyan-100 ring-1 ring-cyan-500/35'
              }
            >
              {advancedFiltersCount}
            </span>
          )}
        </button>
      </div>

      {showAdvanced && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className={
            surfaceLight
              ? 'grid gap-2 border-t border-slate-200 pt-3 md:grid-cols-2 xl:grid-cols-4'
              : 'grid gap-2 border-t border-slate-800/70 pt-3 md:grid-cols-2 xl:grid-cols-4'
          }
        >
          <label className="space-y-1.5">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Empresa
            </span>
            <select
              className={inputCls}
              value={empresaFilter}
              onChange={(e) => onEmpresaFilterChange(e.target.value)}
              aria-label="Filtrar por empresa"
            >
              <option value="">Todas las empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razonSocial}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Estado
            </span>
            <select
              className={inputCls}
              value={estadoFilter}
              onChange={(e) => onEstadoFilterChange(e.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="">Todos los estados</option>
              {estadoOptions.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1.5" aria-label="Filtrar por proyecto">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Proyecto
            </span>
            <input
              type="search"
              className={inputCls}
              placeholder="Buscar proyecto..."
              value={proyectoSearch}
              onChange={(e) => onProyectoSearchChange(e.target.value)}
              aria-label="Buscar en lista de proyectos"
            />
            <select
              className={inputCls}
              value={proyectoFilter}
              onChange={(e) => onProyectoFilterChange(e.target.value)}
              aria-label="Proyecto"
            >
              <option value="">Todos los proyectos</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombreProyecto}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5" aria-label="Filtrar por actividad base">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Actividad base
            </span>
            <select
              className={inputCls}
              value={actividadBaseFilter}
              onChange={(e) => onActividadBaseFilterChange(e.target.value)}
              aria-label="Actividad base"
              disabled={actividadBaseOptions.length === 0}
            >
              <option value="">
                {actividadBaseOptions.length
                  ? 'Todas las actividades'
                  : 'Selecciona proyecto'}
              </option>
              {actividadBaseOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
          <label className="space-y-1.5">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Ordenar por
            </span>
            <select
              className={inputCls}
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as ActivitiesSortField)}
              aria-label="Campo de orden"
            >
              <option value="vencimiento">Fecha de vencimiento</option>
              <option value="inicio">Fecha de inicio</option>
              <option value="prioridad">Prioridad (por fecha)</option>
              <option value="estado">Estado</option>
              <option value="cliente">Cliente</option>
              <option value="proyecto">Proyecto</option>
              <option value="horas_reg">Horas registradas</option>
              <option value="plan">Horas planificadas</option>
              <option value="eco_disp">Económico (cotizado)</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="act-filter-field-label text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Sentido
            </span>
            <select
              className={inputCls}
              value={sortDir}
              onChange={(e) => onSortDirChange(e.target.value as 'asc' | 'desc')}
              aria-label="Sentido del orden"
            >
              <option value="asc">Ascendente</option>
              <option value="desc">Descendente</option>
            </select>
          </label>
          <button
            type="button"
            className={`h-10 self-end rounded-xl border px-3 text-[12px] font-medium transition ${
              surfaceLight
                ? agruparPorProyecto
                  ? 'border-blue-500/40 bg-blue-50 text-blue-900 ring-1 ring-blue-500/20'
                  : 'border-slate-200 bg-white text-slate-600 shadow-sm hover:border-slate-300'
                : agruparPorProyecto
                  ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-100 ring-1 ring-cyan-500/25'
                  : 'border-slate-700/60 bg-slate-950/60 text-slate-300'
            }`}
            onClick={onAgruparPorProyectoToggle}
            aria-pressed={agruparPorProyecto}
            title="Agrupa las tarjetas del tablero por proyecto"
          >
            Agrupar por proyecto
          </button>
        </motion.div>
      )}

      <div
        className={
          surfaceLight
            ? 'flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3'
            : 'flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3'
        }
      >
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Urgencia">
          <button
            type="button"
            className={`${chipBase} ${
              surfaceLight
                ? quickUrgency === 'atrasadas'
                  ? 'border-[#EF4444]/45 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                : quickUrgency === 'atrasadas'
                  ? 'border-rose-500/50 bg-rose-500/20 text-rose-100'
                  : 'border-slate-700/60 bg-slate-900/60 text-slate-200'
            }`}
            onClick={() =>
              onQuickUrgencyChange(quickUrgency === 'atrasadas' ? '' : 'atrasadas')
            }
          >
            <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden />
            Atrasadas
            <span
              className={
                surfaceLight
                  ? 'rounded-full bg-red-100/90 px-1.5 py-0.5 text-[10px] font-semibold text-red-800'
                  : 'rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]'
              }
            >
              {urgencyCounts.atrasadas}
            </span>
          </button>
          <button
            type="button"
            className={`${chipBase} ${
              surfaceLight
                ? quickUrgency === 'criticas'
                  ? 'border-[#F59E0B]/50 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                : quickUrgency === 'criticas'
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-100'
                  : 'border-slate-700/60 bg-slate-900/60 text-slate-200'
            }`}
            onClick={() =>
              onQuickUrgencyChange(quickUrgency === 'criticas' ? '' : 'criticas')
            }
          >
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden />
            Vence en 3 días
            <span
              className={
                surfaceLight
                  ? 'rounded-full bg-amber-100/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900'
                  : 'rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]'
              }
            >
              {urgencyCounts.criticas}
            </span>
          </button>
          <button
            type="button"
            className={`${chipBase} ${
              surfaceLight
                ? venceFilter === 'pronto'
                  ? 'border-slate-400/60 bg-slate-100 text-slate-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                : venceFilter === 'pronto'
                  ? 'border-cyan-500/45 bg-cyan-500/18 text-cyan-100'
                  : 'border-slate-700/60 bg-slate-900/60 text-slate-200'
            }`}
            onClick={() => onVenceFilterChange(venceFilter === 'pronto' ? '' : 'pronto')}
          >
            <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden />
            Vence en 14 días
            <span
              className={
                surfaceLight
                  ? 'rounded-full bg-slate-200/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800'
                  : 'rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]'
              }
            >
              {urgencyCounts.vence14}
            </span>
          </button>
          {!clearDisabled && (
            <button
              type="button"
              className={
                surfaceLight
                  ? 'inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900'
                  : 'inline-flex h-8 items-center rounded-full border border-slate-700/70 bg-slate-900/50 px-3 text-[11px] font-semibold text-slate-300 transition hover:border-slate-500 hover:text-slate-100'
              }
              onClick={onClearFilters}
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            className={
              surfaceLight
                ? 'inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-1'
                : 'inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-700/60 bg-slate-900/60 p-1'
            }
          >
            <button
              type="button"
              className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                surfaceLight
                  ? viewMode === 'board'
                    ? 'bg-[#3B82F6] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  : viewMode === 'board'
                    ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-500/30'
                    : 'text-slate-300 hover:text-slate-100'
              }`}
              onClick={() => onViewModeChange('board')}
            >
              Tablero
            </button>
            <button
              type="button"
              className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                surfaceLight
                  ? viewMode === 'table'
                    ? 'bg-[#3B82F6] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  : viewMode === 'table'
                    ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-500/30'
                    : 'text-slate-300 hover:text-slate-100'
              }`}
              onClick={() => onViewModeChange('table')}
            >
              Tabla
            </button>
            <button
              type="button"
              className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                surfaceLight
                  ? viewMode === 'flow'
                    ? 'bg-[#3B82F6] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  : viewMode === 'flow'
                    ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-500/30'
                    : 'text-slate-300 hover:text-slate-100'
              }`}
              onClick={() => onViewModeChange('flow')}
              title="Vista diagrama: proyecto, actividades y subactividades"
            >
              Diagrama
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
