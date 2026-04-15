function initials(name: string): string {
  const chunks = name.split(/\s+/).filter(Boolean);
  if (!chunks.length) return '?';
  return chunks
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function fullName(
  person:
    | { nombre?: string | null; apellido?: string | null }
    | null
    | undefined,
): string {
  return `${person?.nombre ?? ''} ${person?.apellido ?? ''}`.trim() || 'Sin asignar';
}

export function RoleAvatars({
  responsable,
  supervisor,
}: {
  responsable?:
    | { nombre?: string | null; apellido?: string | null }
    | null
    | undefined;
  supervisor?:
    | { nombre?: string | null; apellido?: string | null }
    | null
    | undefined;
}) {
  const responsableName = fullName(responsable);
  const supervisorName = fullName(supervisor);

  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px]">
      <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/70 pr-2 ring-1 ring-slate-700/60">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-sky-900/45 text-[10px] font-semibold text-sky-100 ring-1 ring-sky-700/45">
          {initials(responsableName)}
        </span>
        <span className="text-slate-400">Resp.</span>
        <span className="max-w-[120px] truncate text-slate-200">{responsableName}</span>
      </span>
      <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/70 pr-2 ring-1 ring-slate-700/60">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-violet-900/45 text-[10px] font-semibold text-violet-100 ring-1 ring-violet-700/45">
          {initials(supervisorName)}
        </span>
        <span className="text-slate-400">Sup.</span>
        <span className="max-w-[120px] truncate text-slate-200">{supervisorName}</span>
      </span>
    </div>
  );
}
