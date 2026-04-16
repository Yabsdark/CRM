import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { createPortal } from 'react-dom';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  apiFetch,
  type Actividad,
  type ActividadPersona,
  type PublicUser,
} from '../../lib/api';
import { userIsActivityResponsable } from '../../lib/actividadPermissions';
import type { UserRole } from '../../lib/roles';

function personLabel(p?: { nombre: string; apellido: string } | null): string {
  if (!p) return '';
  return `${p.nombre} ${p.apellido}`.trim();
}

function MiniAvatar({
  nombre,
  apellido,
  sm,
}: {
  nombre: string;
  apellido: string;
  sm?: boolean;
}) {
  const i = `${nombre[0] ?? ''}${apellido[0] ?? ''}`.toUpperCase() || '?';
  return (
    <span
      className={`act-mini-avatar act-avatar-stack__ring ${sm ? 'act-mini-avatar--sm' : ''}`}
      aria-hidden
    >
      {i}
    </span>
  );
}

function AvatarStack({ people }: { people: ActividadPersona[] }) {
  const n = people.length;
  if (n === 0) return null;
  let shown: ActividadPersona[];
  let extra: number;
  if (n <= 3) {
    shown = people;
    extra = 0;
  } else {
    shown = people.slice(0, 2);
    extra = n - 2;
  }
  return (
    <span className="act-avatar-stack" aria-hidden>
      {shown.map((p) => (
        <MiniAvatar key={p.id} nombre={p.nombre} apellido={p.apellido} sm />
      ))}
      {extra > 0 && (
        <span className="act-mini-avatar act-mini-avatar--sm act-avatar-stack__ring act-avatar-stack__more">
          +{extra}
        </span>
      )}
    </span>
  );
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

type PickerKind = 'responsable' | 'supervisor';

type PickerRow = {
  id: string;
  nombre: string;
  apellido: string;
};

function EquipoPickerPopover({
  open,
  anchorRef,
  search,
  onSearchChange,
  rows,
  loading,
  selectedIds,
  onToggle,
  onClose,
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  search: string;
  onSearchChange: (s: string) => void;
  rows: PickerRow[];
  loading: boolean;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onClose: () => void;
}) {
  const popRef = useRef<HTMLDivElement>(null);
  const popDomId = useId();
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((u) => {
      const s = `${u.nombre} ${u.apellido}`.toLowerCase();
      return s.includes(q);
    });
  }, [rows, search]);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const r = anchorRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 6, left: r.left });
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      onClose();
    };
    const onScroll = () => onClose();
    document.addEventListener('click', onDoc, true);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('click', onDoc, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, onClose, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !pos) return null;

  return createPortal(
    <motion.div
      id={popDomId}
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        zIndex: 10055,
      }}
      initial={{ opacity: 0, scale: 0.95, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
    >
      <div ref={popRef} role="listbox" className="act-equipo-picker">
        <label className="act-equipo-picker-search">
          <span className="sr-only">Buscar integrante</span>
          <input
            type="search"
            autoFocus
            placeholder="Buscar integrante…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onClick={(e) => e.stopPropagation()}
          />
        </label>
        <div className="act-equipo-picker-list">
          {loading ? (
            <div className="act-equipo-picker-muted">Cargando…</div>
          ) : filtered.length === 0 ? (
            <div className="act-equipo-picker-muted">Sin coincidencias</div>
          ) : (
            filtered.map((u) => {
              const sel = selectedIds.has(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  role="option"
                  aria-selected={sel}
                  className="act-equipo-picker-row"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggle(u.id);
                  }}
                >
                  <MiniAvatar nombre={u.nombre} apellido={u.apellido} sm />
                  <span className="act-equipo-picker-name">
                    {personLabel(u)}
                  </span>
                  <span className="act-equipo-picker-check" aria-hidden>
                    {sel ? '✓' : ''}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}

export type ActEquipoColumnProps = {
  a: Actividad;
  rol: UserRole | undefined;
  userId: string | undefined;
  patchEquipo: {
    mutate: (p: {
      id: string;
      idResponsable?: string;
      idSupervisorAsignador?: string | null;
      responsablesIds?: string[];
      supervisoresIds?: string[];
    }) => void;
    isPending: boolean;
  };
  responsableOptions: PublicUser[];
  misSupervisoresLocal: ActividadPersona[];
};

function responsablePeople(a: Actividad): ActividadPersona[] {
  if (a.responsables?.length) return a.responsables;
  if (a.responsable) return [a.responsable];
  return [];
}

function supervisorPeople(a: Actividad): ActividadPersona[] {
  if (a.supervisores?.length) return a.supervisores;
  const sup =
    a.supervisorVista ?? a.supervisorAsignador ?? a.supervisorBVista ?? null;
  if (sup) return [sup];
  return [];
}

export function ActEquipoColumn({
  a,
  rol,
  userId,
  patchEquipo,
  responsableOptions,
  misSupervisoresLocal,
}: ActEquipoColumnProps) {
  const isSubactividad = Boolean(a.idActividadPadre);
  const canEditResponsable =
    rol === 'SUPERVISOR' || rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const canEditSupervisor =
    rol === 'SUPERVISOR' ||
    rol === 'DIRECCION' ||
    rol === 'SUPERADMIN' ||
    (rol === 'RESPONSABLE' &&
      isSubactividad &&
      userIsActivityResponsable(a, userId));

  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [search, setSearch] = useState('');

  const respAnchorRef = useRef<HTMLButtonElement>(null);
  const supAnchorRef = useRef<HTMLButtonElement>(null);

  const { data: supRemote = [], isFetching: supRemoteLoading } = useQuery({
    queryKey: ['team-supervisores-de', a.idResponsable],
    queryFn: () =>
      apiFetch<ActividadPersona[]>(
        `/team/supervisores-de/${encodeURIComponent(a.idResponsable)}`,
      ),
    enabled:
      picker === 'supervisor' && !!a.idResponsable && rol !== 'RESPONSABLE',
    staleTime: 60_000,
  });

  const supervisorRows: PickerRow[] = useMemo(() => {
    if (rol === 'RESPONSABLE') {
      return misSupervisoresLocal.map((u) => ({
        id: u.id,
        nombre: u.nombre,
        apellido: u.apellido,
      }));
    }
    return supRemote.map((u) => ({
      id: u.id,
      nombre: u.nombre,
      apellido: u.apellido,
    }));
  }, [rol, misSupervisoresLocal, supRemote]);

  const responsableRows: PickerRow[] = useMemo(
    () =>
      responsableOptions.map((u) => ({
        id: u.id,
        nombre: u.nombre,
        apellido: u.apellido,
      })),
    [responsableOptions],
  );

  const openPicker = (kind: PickerKind) => {
    setSearch('');
    setPicker((prev) => (prev === kind ? null : kind));
  };

  const closePicker = () => setPicker(null);

  const respSelected = useMemo(() => {
    const ids = a.responsablesIds?.length
      ? a.responsablesIds
      : a.idResponsable
        ? [a.idResponsable]
        : [];
    return new Set(ids);
  }, [a.responsablesIds, a.idResponsable]);

  const supSelected = useMemo(() => {
    const ids = a.supervisoresIds?.length
      ? a.supervisoresIds
      : a.idSupervisorAsignador
        ? [a.idSupervisorAsignador]
        : [];
    return new Set(ids);
  }, [a.supervisoresIds, a.idSupervisorAsignador]);

  const onToggleResponsable = (id: string) => {
    const next = new Set(respSelected);
    if (next.has(id)) {
      if (next.size <= 1) return;
      next.delete(id);
    } else {
      next.add(id);
    }
    patchEquipo.mutate({
      id: a.id,
      responsablesIds: [...next],
    });
  };

  const onToggleSupervisor = (id: string) => {
    const next = new Set(supSelected);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    patchEquipo.mutate({
      id: a.id,
      supervisoresIds: [...next],
    });
  };

  const rPeople = responsablePeople(a);
  const sPeople = supervisorPeople(a);
  const supLoading =
    picker === 'supervisor' && rol !== 'RESPONSABLE' && supRemoteLoading;

  return (
    <div className="act-equipo-inline">
      <div className="act-equipo-inline-badges">
        {rPeople.length > 0 ? (
          <button
            ref={respAnchorRef}
            type="button"
            disabled={!canEditResponsable || patchEquipo.isPending}
            className={`act-equipo-badge group ${canEditResponsable ? 'act-equipo-badge--interactive' : 'act-equipo-badge--readonly'}`}
            onClick={(e) => {
              e.stopPropagation();
              if (!canEditResponsable) return;
              openPicker('responsable');
            }}
          >
            <span className="act-equipo-badge-prefix">Resp:</span>
            <AvatarStack people={rPeople} />
            {canEditResponsable && (
              <ChevronDown className="act-equipo-badge-chevron" />
            )}
          </button>
        ) : canEditResponsable ? (
          <button
            ref={respAnchorRef}
            type="button"
            className="act-equipo-empty-pill"
            disabled={patchEquipo.isPending}
            onClick={(e) => {
              e.stopPropagation();
              openPicker('responsable');
            }}
          >
            + Responsable
          </button>
        ) : (
          <span className="act-tree-muted">—</span>
        )}

        {sPeople.length > 0 ? (
          <button
            ref={supAnchorRef}
            type="button"
            disabled={!canEditSupervisor || patchEquipo.isPending}
            className={`act-equipo-badge group ${canEditSupervisor ? 'act-equipo-badge--interactive' : 'act-equipo-badge--readonly'}`}
            onClick={(e) => {
              e.stopPropagation();
              if (!canEditSupervisor) return;
              openPicker('supervisor');
            }}
          >
            <span className="act-equipo-badge-prefix">Sup:</span>
            <AvatarStack people={sPeople} />
            {canEditSupervisor && (
              <ChevronDown className="act-equipo-badge-chevron" />
            )}
          </button>
        ) : canEditSupervisor ? (
          <button
            ref={supAnchorRef}
            type="button"
            className="act-equipo-empty-pill"
            disabled={patchEquipo.isPending}
            onClick={(e) => {
              e.stopPropagation();
              openPicker('supervisor');
            }}
          >
            + Supervisor
          </button>
        ) : (
          <span className="act-tree-muted">—</span>
        )}
      </div>

      <EquipoPickerPopover
        open={picker === 'responsable'}
        anchorRef={respAnchorRef}
        search={search}
        onSearchChange={setSearch}
        rows={responsableRows}
        loading={false}
        selectedIds={respSelected}
        onToggle={onToggleResponsable}
        onClose={closePicker}
      />
      <EquipoPickerPopover
        open={picker === 'supervisor'}
        anchorRef={supAnchorRef}
        search={search}
        onSearchChange={setSearch}
        rows={supervisorRows}
        loading={supLoading}
        selectedIds={supSelected}
        onToggle={onToggleSupervisor}
        onClose={closePicker}
      />
    </div>
  );
}
