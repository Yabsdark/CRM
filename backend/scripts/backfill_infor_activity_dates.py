import argparse
import os
import re
import unicodedata
from datetime import date

import psycopg
from openpyxl import load_workbook

from import_infor_pruebas_transferir import EXCEL_PATH, as_iso_date, normalize_text


MAX_SCAN_COL = 128


def today_iso() -> str:
    return date.today().isoformat()


def strip_url_suffix(text: str) -> str:
    return re.sub(r"\s*\(https?://[^)]*\)", "", text, flags=re.IGNORECASE).strip()


def exact_text(value: str | None) -> str:
    text = strip_url_suffix(normalize_text(value))
    if not text:
        return ""
    return re.sub(r"\s+", " ", text).strip().casefold()


def canonical_text(value: str | None) -> str:
    text = strip_url_suffix(normalize_text(value))
    if not text:
        return ""
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.upper()
    text = re.sub(r"[^A-Z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def extract_sgi_code(value: str | None) -> str | None:
    text = normalize_text(value)
    if not text:
        return None
    m = re.fullmatch(r"(\d+)", text)
    if m:
        return m.group(1)
    m = re.fullmatch(r"ACTIVIDAD\s+SGI\s*\[(\d+)\]", text, flags=re.IGNORECASE)
    if m:
        return m.group(1)
    return None


def header_index(headers: list[str], *names: str) -> int | None:
    by_name = {h: i + 1 for i, h in enumerate(headers) if h}
    for name in names:
        if name in by_name:
            return by_name[name]
    return None


def sheet_cell(ws, row: int, col: int | None):
    if not col:
        return None
    return ws.cell(row, col).value


def row_cell(row_values: tuple, col: int | None):
    if not col:
        return None
    idx = col - 1
    if idx < 0 or idx >= len(row_values):
        return None
    return row_values[idx]


def min_iso(a: str | None, b: str) -> str:
    if not a:
        return b
    return a if a <= b else b


def max_iso(a: str | None, b: str) -> str:
    if not a:
        return b
    return a if a >= b else b


def load_activity_index(cur):
    cur.execute(
        """
        select
            a.id,
            a.titulo,
            a.id_actividad_padre,
            a.inicio_planeado,
            a.revision_hasta,
            e.razon_social as empresa,
            p.nombre_proyecto as proyecto,
            parent.id as parent_id,
            parent.titulo as parent_titulo
        from actividades a
        left join empresas e on e.id = a.id_empresa
        left join proyectos p on p.id = a.id_proyecto
        left join actividades parent on parent.id = a.id_actividad_padre
        where a.activo = true
        """
    )
    rows = cur.fetchall()

    parent_by_code_company_project: dict[tuple[str, str, str], list[dict]] = {}
    parent_by_code_company: dict[tuple[str, str], list[dict]] = {}
    parent_by_code: dict[str, list[dict]] = {}
    child_by_parent_title: dict[tuple[str, str], list[dict]] = {}
    child_by_parent_exact_title: dict[tuple[str, str], list[dict]] = {}
    child_by_company_project_title: dict[tuple[str, str, str], list[dict]] = {}
    child_by_company_title: dict[tuple[str, str], list[dict]] = {}
    child_by_project_title: dict[tuple[str, str], list[dict]] = {}
    child_by_code_title: dict[tuple[str, str], list[dict]] = {}
    child_by_title: dict[str, list[dict]] = {}
    child_by_code_exact_title: dict[tuple[str, str], list[dict]] = {}
    child_by_exact_title: dict[str, list[dict]] = {}

    for row in rows:
        item = {
            "id": row[0],
            "titulo": row[1],
            "id_actividad_padre": row[2],
            "inicio_planeado": row[3],
            "revision_hasta": row[4],
            "empresa": row[5] or "",
            "proyecto": row[6] or "",
            "parent_id": row[7],
            "parent_titulo": row[8] or "",
        }
        canon_company = canonical_text(item["empresa"])
        canon_project = canonical_text(item["proyecto"])
        canon_title = canonical_text(item["titulo"])
        exact_title = exact_text(item["titulo"])
        parent_code = extract_sgi_code(item["parent_titulo"])

        if item["id_actividad_padre"] is None:
            code = extract_sgi_code(item["titulo"])
            if code:
                parent_by_code.setdefault(code, []).append(item)
                parent_by_code_company.setdefault((code, canon_company), []).append(item)
                parent_by_code_company_project.setdefault(
                    (code, canon_company, canon_project), []
                ).append(item)
            continue

        child_by_parent_title.setdefault((item["id_actividad_padre"], canon_title), []).append(
            item
        )
        if exact_title:
            child_by_parent_exact_title.setdefault(
                (item["id_actividad_padre"], exact_title), []
            ).append(item)
        child_by_company_title.setdefault((canon_company, canon_title), []).append(item)
        child_by_project_title.setdefault((canon_project, canon_title), []).append(item)
        if parent_code:
            child_by_code_title.setdefault((parent_code, canon_title), []).append(item)
            if exact_title:
                child_by_code_exact_title.setdefault((parent_code, exact_title), []).append(item)
        child_by_title.setdefault(canon_title, []).append(item)
        if exact_title:
            child_by_exact_title.setdefault(exact_title, []).append(item)
        child_by_company_project_title.setdefault(
            (canon_company, canon_project, canon_title), []
        ).append(item)

    return {
        "parent_by_code_company_project": parent_by_code_company_project,
        "parent_by_code_company": parent_by_code_company,
        "parent_by_code": parent_by_code,
        "child_by_parent_title": child_by_parent_title,
        "child_by_parent_exact_title": child_by_parent_exact_title,
        "child_by_company_project_title": child_by_company_project_title,
        "child_by_company_title": child_by_company_title,
        "child_by_project_title": child_by_project_title,
        "child_by_code_title": child_by_code_title,
        "child_by_title": child_by_title,
        "child_by_code_exact_title": child_by_code_exact_title,
        "child_by_exact_title": child_by_exact_title,
    }


def unique_by_id(rows: list[dict]) -> list[dict]:
    seen: set[str] = set()
    out: list[dict] = []
    for row in rows:
        row_id = row["id"]
        if row_id in seen:
            continue
        seen.add(row_id)
        out.append(row)
    return out


def resolve_parent_rows(indexes, code: str | None, company: str, project: str) -> list[dict]:
    if not code:
        return []
    canon_company = canonical_text(company)
    canon_project = canonical_text(project)
    rows: list[dict] = []
    rows.extend(
        indexes["parent_by_code_company_project"].get((code, canon_company, canon_project), [])
    )
    rows.extend(indexes["parent_by_code_company"].get((code, canon_company), []))
    rows.extend(indexes["parent_by_code"].get(code, []))
    return unique_by_id(rows)


def resolve_child_rows(
    indexes,
    parent_rows: list[dict],
    code: str | None,
    company: str,
    project: str,
    exact_candidates: list[str],
    candidates: list[str],
):
    found: list[dict] = []
    canon_company = canonical_text(company)
    canon_project = canonical_text(project)

    for exact_cand in exact_candidates:
        if not exact_cand:
            continue
        if parent_rows:
            for parent in parent_rows:
                found.extend(
                    indexes["child_by_parent_exact_title"].get((parent["id"], exact_cand), [])
                )
        if found:
            continue
        if code:
            found.extend(indexes["child_by_code_exact_title"].get((code, exact_cand), []))
        if found:
            continue
        found.extend(indexes["child_by_exact_title"].get(exact_cand, []))
    if found:
        return unique_by_id(found)

    for cand in candidates:
        if not cand:
            continue
        if parent_rows:
            for parent in parent_rows:
                found.extend(indexes["child_by_parent_title"].get((parent["id"], cand), []))
        if found:
            continue
        if code:
            found.extend(indexes["child_by_code_title"].get((code, cand), []))
        if found:
            continue
        found.extend(
            indexes["child_by_company_project_title"].get((canon_company, canon_project, cand), [])
        )
        if found:
            continue
        found.extend(indexes["child_by_company_title"].get((canon_company, cand), []))
        if found:
            continue
        found.extend(indexes["child_by_project_title"].get((canon_project, cand), []))
        if found:
            continue
        found.extend(indexes["child_by_title"].get(cand, []))

    return unique_by_id(found)


def main() -> None:
    parser = argparse.ArgumentParser(description="Backfill de fechas desde el Excel hacia actividades existentes.")
    parser.add_argument("--dry-run", action="store_true", help="Solo calcula coincidencias; no actualiza la BD.")
    args = parser.parse_args()

    wb = load_workbook(EXCEL_PATH, data_only=True, read_only=True)
    ws = wb["Hoja1"]
    scan_col_limit = min(ws.max_column, MAX_SCAN_COL)
    headers = [normalize_text(ws.cell(1, c).value) for c in range(1, scan_col_limit + 1)]

    col_empresa = header_index(headers, "Empresa")
    col_proyecto = header_index(headers, "Proyectos SGI")
    col_general = header_index(headers, "Actividad General")
    col_especifica = header_index(headers, "Actividad Específica")
    col_asignacion = header_index(headers, "Asignación act. SGI")
    col_inicio = header_index(headers, "Fecha de inicio")
    col_revision = header_index(headers, "Fecha revision")
    col_liberacion = header_index(headers, "Fecha de liberación")

    required = {
        "Empresa": col_empresa,
        "Proyectos SGI": col_proyecto,
        "Actividad General": col_general,
        "Asignación act. SGI": col_asignacion,
        "Fecha de inicio": col_inicio,
        "Fecha revision": col_revision,
        "Fecha de liberación": col_liberacion,
    }
    missing = [name for name, col in required.items() if not col]
    if missing:
        raise RuntimeError(f"Faltan columnas requeridas en el Excel: {missing}")

    conn_str = (
        f"host={os.getenv('DATABASE_HOST', 'localhost')} "
        f"port={os.getenv('DATABASE_PORT', '5433')} "
        f"dbname={os.getenv('DATABASE_NAME', 'erp_crm')} "
        f"user={os.getenv('DATABASE_USER', 'postgres')} "
        f"password={os.getenv('DATABASE_PASSWORD', 'postgres')}"
    )

    stats = {
        "rows_scanned": 0,
        "rows_skipped": 0,
        "rows_without_match": 0,
        "parent_matches": 0,
        "child_matches": 0,
        "parents_updated": 0,
        "children_updated": 0,
    }
    unmatched_examples: list[str] = []

    with psycopg.connect(conn_str) as conn:
        with conn.cursor() as cur:
            indexes = load_activity_index(cur)
            parent_updates: dict[str, dict[str, str]] = {}
            child_updates: dict[str, dict[str, str]] = {}

            for row_number, row_values in enumerate(
                ws.iter_rows(min_row=2, max_col=scan_col_limit, values_only=True),
                start=2,
            ):
                stats["rows_scanned"] += 1

                empresa = normalize_text(row_cell(row_values, col_empresa))
                proyecto = normalize_text(row_cell(row_values, col_proyecto))
                general = normalize_text(row_cell(row_values, col_general))
                especifica = normalize_text(row_cell(row_values, col_especifica))
                sgi = normalize_text(row_cell(row_values, col_asignacion))

                if not empresa or not general:
                    stats["rows_skipped"] += 1
                    continue

                fecha_inicio = as_iso_date(row_cell(row_values, col_inicio)) or today_iso()
                fecha_revision = as_iso_date(row_cell(row_values, col_revision)) or fecha_inicio
                fecha_fin = as_iso_date(row_cell(row_values, col_liberacion)) or today_iso()

                parent_rows = resolve_parent_rows(indexes, sgi or None, empresa, proyecto)
                candidate_titles = []
                exact_candidate_titles = []
                if general and especifica:
                    exact_candidate_titles.append(exact_text(f"{general} — {especifica}"))
                if general and especifica:
                    candidate_titles.append(canonical_text(f"{general} — {especifica}"))
                if general:
                    exact_candidate_titles.append(exact_text(general))
                if general:
                    candidate_titles.append(canonical_text(general))
                if especifica:
                    exact_candidate_titles.append(exact_text(especifica))
                if especifica:
                    candidate_titles.append(canonical_text(especifica))
                exact_candidate_titles = [
                    x for i, x in enumerate(exact_candidate_titles) if x and x not in exact_candidate_titles[:i]
                ]
                candidate_titles = [x for i, x in enumerate(candidate_titles) if x and x not in candidate_titles[:i]]

                child_rows = resolve_child_rows(
                    indexes,
                    parent_rows,
                    sgi or None,
                    empresa,
                    proyecto,
                    exact_candidate_titles,
                    candidate_titles,
                )

                if not parent_rows and not child_rows:
                    stats["rows_without_match"] += 1
                    if len(unmatched_examples) < 12:
                        unmatched_examples.append(
                            f"row {row_number}: empresa={empresa!r}, proyecto={proyecto!r}, sgi={sgi!r}, general={general!r}, especifica={especifica!r}"
                        )
                    continue

                stats["parent_matches"] += len(parent_rows)
                stats["child_matches"] += len(child_rows)

                for parent in parent_rows:
                    item = parent_updates.setdefault(
                        parent["id"],
                        {
                            "inicio_planeado": fecha_inicio,
                            "revision_desde": fecha_revision,
                            "revision_hasta": fecha_fin,
                        },
                    )
                    item["inicio_planeado"] = min_iso(item["inicio_planeado"], fecha_inicio)
                    item["revision_desde"] = min_iso(item["revision_desde"], fecha_revision)
                    item["revision_hasta"] = max_iso(item["revision_hasta"], fecha_fin)

                for child in child_rows:
                    item = child_updates.setdefault(
                        child["id"],
                        {
                            "inicio_planeado": fecha_inicio,
                            "revision_desde": fecha_revision,
                            "revision_hasta": fecha_fin,
                        },
                    )
                    item["inicio_planeado"] = min_iso(item["inicio_planeado"], fecha_inicio)
                    item["revision_desde"] = min_iso(item["revision_desde"], fecha_revision)
                    item["revision_hasta"] = max_iso(item["revision_hasta"], fecha_fin)

            if not args.dry_run:
                for activity_id, payload in parent_updates.items():
                    cur.execute(
                        """
                        update actividades
                        set inicio_planeado = %s,
                            revision_desde = %s,
                            revision_hasta = %s
                        where id = %s
                          and (
                            inicio_planeado is distinct from %s
                            or revision_desde is distinct from %s
                            or revision_hasta is distinct from %s
                          )
                        """,
                        (
                            payload["inicio_planeado"],
                            payload["revision_desde"],
                            payload["revision_hasta"],
                            activity_id,
                            payload["inicio_planeado"],
                            payload["revision_desde"],
                            payload["revision_hasta"],
                        ),
                    )
                    stats["parents_updated"] += cur.rowcount

                for activity_id, payload in child_updates.items():
                    cur.execute(
                        """
                        update actividades
                        set inicio_planeado = %s,
                            revision_desde = %s,
                            revision_hasta = %s
                        where id = %s
                          and (
                            inicio_planeado is distinct from %s
                            or revision_desde is distinct from %s
                            or revision_hasta is distinct from %s
                          )
                        """,
                        (
                            payload["inicio_planeado"],
                            payload["revision_desde"],
                            payload["revision_hasta"],
                            activity_id,
                            payload["inicio_planeado"],
                            payload["revision_desde"],
                            payload["revision_hasta"],
                        ),
                    )
                    stats["children_updated"] += cur.rowcount

        if args.dry_run:
            conn.rollback()
        else:
            conn.commit()

    print("Backfill de fechas completado." if not args.dry_run else "Backfill de fechas (dry-run).")
    for key, value in stats.items():
        print(f"- {key}: {value}")
    if unmatched_examples:
        print("- unmatched_examples:")
        for item in unmatched_examples:
            print(f"  * {item}")


if __name__ == "__main__":
    main()
