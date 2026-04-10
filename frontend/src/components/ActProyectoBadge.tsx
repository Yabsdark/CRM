/**
 * Badge compacto para nombre de proyecto (tablero / tabla actividades).
 * No es editable: solo refuerza jerarquía visual en dark mode.
 */
export function ActProyectoBadge({
  nombre,
  className,
}: {
  nombre: string | null | undefined;
  className?: string;
}) {
  const v = (nombre ?? '').trim();
  if (!v) {
    return (
      <span
        className={`act-proyecto-badge act-proyecto-badge--empty${className ? ` ${className}` : ''}`}
      >
        Sin proyecto
      </span>
    );
  }
  return (
    <span
      className={`act-proyecto-badge${className ? ` ${className}` : ''}`}
      title={v}
    >
      {v}
    </span>
  );
}
