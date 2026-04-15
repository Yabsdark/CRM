function dateText(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

export function DateInfoPanel({
  inicio,
  revision,
  vencimiento,
  vencimientoHint,
}: {
  inicio: string | null | undefined;
  revision: string | null | undefined;
  vencimiento: string | null | undefined;
  vencimientoHint?: string | null;
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/55 p-2.5">
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11px]">
        <span className="text-slate-500">Inicio:</span>
        <span className="font-medium text-slate-200">{dateText(inicio)}</span>
        <span className="text-slate-500">Revisión:</span>
        <span className="font-medium text-slate-200">{dateText(revision)}</span>
        <span className="text-slate-500">Vence:</span>
        <span className="flex flex-wrap items-center gap-2 font-medium text-slate-200">
          {dateText(vencimiento)}
          {vencimientoHint ? (
            <span className="rounded-md bg-emerald-900/35 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100 ring-1 ring-emerald-700/35">
              {vencimientoHint}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
