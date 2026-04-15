import type { ActivitiesSortField, Company, Project } from '../../../lib/api';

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
  viewMode: 'board' | 'table';
  onViewModeChange: (v: 'board' | 'table') => void;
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
  return (
    <div
      className="act-toolbar-row act-toolbar-row--ops rounded-xl border border-slate-800/60 bg-slate-950/35 p-3 shadow-inner shadow-black/20 ring-1 ring-slate-800/40 backdrop-blur-sm"
      role="search"
    >
      <input
        type="search"
        className="act-toolbar-input act-toolbar-input--search min-w-[12rem] flex-[1.2]"
        placeholder="Buscar por título o empresa…"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label="Buscar actividades"
      />
      <select
        className="act-toolbar-input"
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
        className="act-toolbar-input"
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
      <div
        className="act-toolbar-proyecto-filter min-w-[14rem] flex-[1.1]"
        aria-label="Filtrar por proyecto"
      >
        <span className="act-chip-group-label">Proyecto</span>
        <input
          type="search"
          className="act-toolbar-input act-toolbar-input--proyecto-q"
          placeholder="Buscar proyecto…"
          value={proyectoSearch}
          onChange={(e) => onProyectoSearchChange(e.target.value)}
          aria-label="Buscar en lista de proyectos"
        />
        <select
          className="act-toolbar-input act-toolbar-input--proyecto"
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
      <div className="act-toolbar-ops-chips" aria-label="Urgencia">
        <span className="act-chip-group-label">Urgencia</span>
        <button
          type="button"
          className={`act-chip-urgency${quickUrgency === 'atrasadas' ? ' act-chip-urgency--on' : ''}`}
          onClick={() =>
            onQuickUrgencyChange(quickUrgency === 'atrasadas' ? '' : 'atrasadas')
          }
        >
          Atrasadas{' '}
          <span className="act-chip-urgency__n">{urgencyCounts.atrasadas}</span>
        </button>
        <button
          type="button"
          className={`act-chip-urgency${quickUrgency === 'criticas' ? ' act-chip-urgency--on' : ''}`}
          onClick={() =>
            onQuickUrgencyChange(quickUrgency === 'criticas' ? '' : 'criticas')
          }
        >
          Vence en 3 días{' '}
          <span className="act-chip-urgency__n">{urgencyCounts.criticas}</span>
        </button>
        <button
          type="button"
          className={`act-chip-urgency act-chip-urgency--muted${venceFilter === 'pronto' ? ' act-chip-urgency--on' : ''}`}
          onClick={() =>
            onVenceFilterChange(venceFilter === 'pronto' ? '' : 'pronto')
          }
        >
          Vence en 14 días{' '}
          <span className="act-chip-urgency__n">{urgencyCounts.vence14}</span>
        </button>
      </div>
      <label className="act-sort-field">
        <span className="act-sort-field__label">Ordenar por</span>
        <select
          className="act-sort-field__select"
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
      <label className="act-sort-field">
        <span className="act-sort-field__label">Sentido</span>
        <select
          className="act-sort-field__select"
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
        className={`act-toolbar-group-toggle${agruparPorProyecto ? ' act-toolbar-group-toggle--on' : ''}`}
        onClick={onAgruparPorProyectoToggle}
        aria-pressed={agruparPorProyecto}
        title="Agrupa las tarjetas del tablero por proyecto"
      >
        Agrupar por proyecto
      </button>
      <div
        className="act-view-toggle"
        role="group"
        aria-label="Vista de listado"
      >
        <button
          type="button"
          className={viewMode === 'board' ? 'active' : undefined}
          onClick={() => onViewModeChange('board')}
        >
          Tablero
        </button>
        <button
          type="button"
          className={viewMode === 'table' ? 'active' : undefined}
          onClick={() => onViewModeChange('table')}
        >
          Tabla
        </button>
      </div>
      <button
        type="button"
        className="act-toolbar-clear"
        onClick={onClearFilters}
        disabled={clearDisabled}
      >
        Limpiar filtros
      </button>
    </div>
  );
}
