import type {
  ActivitiesSortField,
  Company,
  Project,
  ProjectBaseActivity,
} from '../../../lib/api';
import { motion } from 'motion/react';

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
  projectOptions: Project[];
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
}: ActivitiesFiltersProps) {
  const inputCls =
    'h-10 rounded-xl border border-slate-700/60 bg-slate-950/70 px-3 text-[12px] text-slate-200 ring-1 ring-slate-800/40 transition placeholder:text-slate-500 focus:border-cyan-500/45 focus:outline-none focus:ring-cyan-500/25';
  const chipBase =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition';

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="act-activities-filters space-y-3 rounded-3xl border border-slate-800/70 bg-gradient-to-br from-[#0a142f]/80 to-[#050c1f]/85 p-4 shadow-[0_14px_42px_rgba(2,6,23,0.45)] ring-1 ring-slate-800/50 backdrop-blur-md"
      role="search"
    >
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
        <input
          type="search"
          className={`${inputCls} xl:col-span-2`}
          placeholder="Buscar por titulo o empresa..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Buscar actividades"
        />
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
        <button
          type="button"
          className={`h-10 rounded-xl border px-3 text-[12px] font-medium transition ${
            agruparPorProyecto
              ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-100 ring-1 ring-cyan-500/25'
              : 'border-slate-700/60 bg-slate-950/60 text-slate-300'
          }`}
          onClick={onAgruparPorProyectoToggle}
          aria-pressed={agruparPorProyecto}
          title="Agrupa las tarjetas del tablero por proyecto"
        >
          Agrupar por proyecto
        </button>
      </div>

      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Urgencia">
          <span className="act-filter-field-label mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Urgencia
          </span>
          <button
            type="button"
            className={`${chipBase} ${
              quickUrgency === 'atrasadas'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-100'
                : 'border-slate-700/60 bg-slate-900/60 text-slate-300'
            }`}
            onClick={() =>
              onQuickUrgencyChange(quickUrgency === 'atrasadas' ? '' : 'atrasadas')
            }
          >
            Atrasadas
            <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">
              {urgencyCounts.atrasadas}
            </span>
          </button>
          <button
            type="button"
            className={`${chipBase} ${
              quickUrgency === 'criticas'
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-100'
                : 'border-slate-700/60 bg-slate-900/60 text-slate-300'
            }`}
            onClick={() =>
              onQuickUrgencyChange(quickUrgency === 'criticas' ? '' : 'criticas')
            }
          >
            Vence en 3 días
            <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">
              {urgencyCounts.criticas}
            </span>
          </button>
          <button
            type="button"
            className={`${chipBase} ${
              venceFilter === 'pronto'
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-100'
                : 'border-slate-700/60 bg-slate-900/60 text-slate-300'
            }`}
            onClick={() => onVenceFilterChange(venceFilter === 'pronto' ? '' : 'pronto')}
          >
            Vence en 14 días
            <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">
              {urgencyCounts.vence14}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-700/60 bg-slate-900/60 p-1">
            <button
              type="button"
              className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                viewMode === 'board'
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
                viewMode === 'table'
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
                viewMode === 'flow'
                  ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-500/30'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
              onClick={() => onViewModeChange('flow')}
              title="Vista diagrama: proyecto, actividades y subactividades"
            >
              Diagrama
            </button>
          </div>
          <button
            type="button"
            className="h-9 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 text-[12px] font-medium text-slate-300 transition hover:border-slate-500/60 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
            onClick={onClearFilters}
            disabled={clearDisabled}
          >
            Limpiar filtros
          </button>
        </div>
      </div>
    </motion.section>
  );
}
