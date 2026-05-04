"""
Actualiza proyectos en BD desde CSV de fechas/horas maestras.

Columnas usadas (cabecera esperada en la primera fila):
- Nombre del proyecto
- Clave proyecto → folio_proyecto (prioridad de emparejamiento)
- Cliente → opcional para desambiguar
- Fecha de inicio, Fecha de finalización (formato dd/mm/aaaa; vacío = no cambia)
- Total de horas (ej. «1400 horas 0 minutos»; también acepta décimales con coma)

Además de `proyectos`, actualiza las **actividades raíz** (`id_actividad_padre` nulo)
del proyecto para que el cronograma y la tabla reflejen las mismas fechas y
horas plan que ves en la app (antes solo cambiaba la ficha proyecto).
"""

from __future__ import annotations

import csv
import os
import re
from datetime import date
from decimal import Decimal, InvalidOperation

import psycopg

CSV_PATH = r"C:\Users\Conalep2\Documents\Python programas\CRM\Informaicon\fechas de el proyecto.csv"


def normalize_text(value: object) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_project_match(name: str) -> str:
    text = normalize_text(name)
    text = text.strip("|").strip()
    text = re.sub(r"\([^)]*\)", " ", text)
    text = re.sub(r"\s+,", ",", text)
    text = re.sub(r"\s+", " ", text).strip(" ,")
    return text.lower()


def db_name_match_keys(db_name: str) -> list[str]:
    """Claves para cruzar Excel vs CRM (nombres compuestos tipo «Sin título, SMC - …»)."""
    base = normalize_project_match(db_name)
    keys = {base} if base else set()
    raw = normalize_text(db_name)
    if "," in raw:
        for part in raw.split(","):
            k = normalize_project_match(part)
            if len(k) >= 3:
                keys.add(k)
    return list(keys)


def parse_ddmmyyyy(raw: object) -> str | None:
    s = normalize_text(raw)
    if not s:
        return None
    parts = [p for p in re.split(r"[/.\-]", s) if p]
    if len(parts) != 3:
        return None
    try:
        d, m, y = int(parts[0]), int(parts[1]), int(parts[2])
        return date(y, m, d).isoformat()
    except (ValueError, OverflowError):
        return None


def csv_field(row: dict[str, str], *needles: str) -> str:
    """Localiza una columna aunque venga corrupto el UTF-8 en el encabezado (CSV de Excel)."""
    if not needles:
        return ""
    lows = tuple(n.strip().lower() for n in needles if n.strip())
    for key in row:
        lk = normalize_text(key).lower()
        if all(n in lk for n in lows):
            return normalize_text(row.get(key))
    return ""


def parse_hours_estimate_cell(raw: object) -> Decimal | None:
    """Columna «Horas estimadas» (número plano)."""
    s = normalize_text(raw).replace(",", ".")
    if not s:
        return None
    try:
        n = Decimal(s)
        return n if n > 0 else None
    except (InvalidOperation, ValueError):
        return None


def parse_total_hours(raw: object) -> Decimal | None:
    s = normalize_text(raw).lower()
    if not s or s == "0 minutos":
        return None
    # "1400 horas 0 minutos" | "51 horas 44 minutos"
    m = re.search(
        r"(\d+)\s*horas?(?:\s*(\d+)\s*min(?:utos?)?)?",
        s,
        re.IGNORECASE,
    )
    if m:
        h = int(m.group(1))
        mins = int(m.group(2) or 0)
        return Decimal(h) + Decimal(mins) / Decimal(60)

    # Fallback: número decimal con coma o punto
    t = s.replace(" ", "").replace("%", "")
    t = t.replace(",", ".")
    try:
        d = Decimal(t)
        return d if d > 0 else None
    except (InvalidOperation, ValueError):
        return None


def conn_str() -> str:
    return (
        f"host={os.getenv('DATABASE_HOST', 'localhost')} "
        f"port={os.getenv('DATABASE_PORT', '5433')} "
        f"dbname={os.getenv('DATABASE_NAME', 'erp_crm')} "
        f"user={os.getenv('DATABASE_USER', 'postgres')} "
        f"password={os.getenv('DATABASE_PASSWORD', 'postgres')}"
    )


def load_projects(cur) -> tuple[dict[str, list[tuple]], dict[str, list[tuple]]]:
    """Por folio normalizado; por clave(s) de nombre -> filas proyecto."""
    cur.execute(
        """
        select p.id, p.nombre_proyecto, p.folio_proyecto, p.id_empresa,
               lower(trim(e.razon_social))
        from proyectos p
        join empresas e on e.id = p.id_empresa
        """
    )
    by_folio: dict[str, list[tuple]] = {}
    by_name: dict[str, list[tuple]] = {}
    for pid, nombre, folio, id_emp, razon in cur.fetchall():
        row = (pid, nombre, id_emp, razon or "")
        for key_n in db_name_match_keys(nombre or ""):
            by_name.setdefault(key_n, []).append(row)
        if folio and normalize_text(folio):
            fk = normalize_text(folio).lower()
            by_folio.setdefault(fk, []).append(row)
    # dedupe same id under same key
    for k, lst in list(by_name.items()):
        seen: set[str] = set()
        deduped = []
        for r in lst:
            if r[0] in seen:
                continue
            seen.add(r[0])
            deduped.append(r)
        by_name[k] = deduped
    return by_folio, by_name


def disambiguate_cands(cands: list[tuple], cliente: str) -> list[tuple]:
    """Evita pisar registros tipo «SMC Prueba» si existe el mismo proyecto en empresa real."""
    if len(cands) <= 1 or normalize_text(cliente):
        return cands
    real = [
        c
        for c in cands
        if c[3] and "prueba" not in c[3] and "sandbox" not in c[3]
    ]
    return real if real else cands


def resolve_rows(
    clave: str,
    nombre_csv: str,
    cliente: str,
    by_folio: dict[str, list[tuple]],
    by_name: dict[str, list[tuple]],
) -> list[tuple]:
    """Devuelve todas las filas CRM que aplican al renglón del CSV."""
    clave_n = normalize_text(clave).lower()
    if clave_n:
        cands = by_folio.get(clave_n, [])
        if len(cands) == 1:
            return disambiguate_cands(cands, cliente)
        if len(cands) > 1 and cliente:
            cl = normalize_project_match(cliente)
            filt = [
                c
                for c in cands
                if c[3] == cl or (c[3] and cl and cl in c[3])
            ]
            if filt:
                return disambiguate_cands(filt, cliente)
        if cands:
            return disambiguate_cands(cands, cliente)

    key = normalize_project_match(nombre_csv)
    cands = by_name.get(key, [])
    if len(cands) == 1:
        return disambiguate_cands(cands, cliente)
    if len(cands) > 1 and cliente:
        cl = normalize_project_match(cliente)
        filt = [
            c for c in cands if c[3] == cl or (c[3] and cl and cl in c[3])
        ]
        if filt:
            return disambiguate_cands(filt, cliente)
    return disambiguate_cands(cands, cliente)


def sync_project_root_activities(
    cur,
    id_proyecto: str,
    *,
    fi: str | None,
    ff: str | None,
    hrs: Decimal | None,
) -> int:
    """
    Propaga fechas/horas del CSV a actividades raíz del proyecto (sin padre).
    Cronograma UI usa inicio_planeado + revision_* por actividad, no solo proyecto.
    """
    cur.execute(
        """
        select id
        from actividades
        where id_proyecto = %s
          and id_actividad_padre is null
          and activo = true
        order by created_at asc
        """,
        (id_proyecto,),
    )
    ids = [row[0] for row in cur.fetchall()]
    if not ids:
        return 0

    n = len(ids)
    per_h: Decimal | None = None
    if hrs is not None and hrs > 0:
        per_h = (hrs / Decimal(n)).quantize(Decimal("0.01"))

    updated = 0
    for aid in ids:
        asets: list[str] = []
        aval: list = []
        if fi:
            asets.append("inicio_planeado = %s")
            aval.append(fi)
            asets.append("revision_desde = %s")
            aval.append(fi)
        if ff:
            asets.append("revision_hasta = %s")
            aval.append(ff)
        if per_h is not None:
            asets.append("duracion_estimada_horas = %s")
            aval.append(str(per_h))
        if not asets:
            continue
        aval.append(aid)
        cur.execute(
            f"update actividades set {', '.join(asets)} where id = %s",
            aval,
        )
        updated += 1
    return updated


def main() -> None:
    with open(CSV_PATH, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    stats = {
        "csv_rows": len(rows),
        "project_rows_updated": 0,
        "activity_roots_touched": 0,
        "csv_rows_applied": 0,
        "skipped_no_match": 0,
        "skipped_no_updates": 0,
    }

    with psycopg.connect(conn_str()) as conn:
        with conn.cursor() as cur:
            by_folio, by_name = load_projects(cur)

            for r in rows:
                nombre = normalize_text(
                    csv_field(r, "nombre", "proyecto")
                    or r.get("Nombre del proyecto", "")
                )
                if not nombre:
                    stats["skipped_no_match"] += 1
                    continue

                clave = csv_field(r, "clave", "proyecto") or normalize_text(
                    r.get("Clave proyecto", "")
                )
                cliente = csv_field(r, "cliente") or normalize_text(
                    r.get("Cliente", "")
                )

                resolved = resolve_rows(clave, nombre, cliente, by_folio, by_name)
                if not resolved:
                    stats["skipped_no_match"] += 1
                    continue

                fi = parse_ddmmyyyy(
                    csv_field(r, "fecha", "inicio")
                    or r.get("Fecha de inicio")
                )
                ff = parse_ddmmyyyy(
                    csv_field(r, "fecha", "final")
                    or r.get("Fecha de finalización")
                )
                total_col = (
                    csv_field(r, "total", "horas")
                    or csv_field(r, "total")
                    or r.get("Total de horas", "")
                )
                hrs = parse_total_hours(total_col)
                if hrs is None:
                    hest = (
                        csv_field(r, "horas", "estimada")
                        or r.get("Horas estimadas", "")
                    )
                    hrs = parse_hours_estimate_cell(hest)

                sets: list[str] = []
                vals: list = []

                if fi:
                    sets.append("fecha_inicio = %s")
                    vals.append(fi)
                if ff:
                    sets.append("fecha_fin_plan = %s")
                    vals.append(ff)
                if hrs is not None and hrs > 0:
                    sets.append("horas_planeadas_base = %s")
                    vals.append(f"{hrs.quantize(Decimal('0.01'))}")

                if not sets:
                    stats["skipped_no_updates"] += 1
                    continue

                row_touch = 0
                act_touch = 0
                for tup in resolved:
                    pid = tup[0]
                    v = vals.copy()
                    v.append(pid)
                    sql = f"update proyectos set {', '.join(sets)} where id = %s"
                    cur.execute(sql, v)
                    row_touch += 1
                    act_touch += sync_project_root_activities(
                        cur,
                        str(pid),
                        fi=fi,
                        ff=ff,
                        hrs=hrs,
                    )
                stats["project_rows_updated"] += row_touch
                stats["activity_roots_touched"] += act_touch
                stats["csv_rows_applied"] += 1

        conn.commit()

    print("Actualización proyectos + actividades raíz (fechas + horas desde CSV):")
    for k, v in stats.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
