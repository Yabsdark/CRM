import os
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

import psycopg
from openpyxl import load_workbook


EXCEL_PATH = r"C:\Users\Conalep2\Documents\Python programas\CRM\Informaicon\infor pruebas transferir.xlsx"
MAX_SCAN_COL = 128


def normalize_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_key(value: str) -> str:
    return normalize_text(value).lower()


def normalize_project_name(value) -> str:
    text = normalize_text(value)
    if not text:
        return ""
    text = re.sub(r"\([^)]*https?://[^)]*\)", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*\([^)]*\)$", " ", text)
    text = re.sub(r"\s+,", ",", text)
    text = re.sub(r",\s*,+", ",", text)
    text = re.sub(r"\s+", " ", text).strip(" ,")
    return text


def normalize_sgi_title(value) -> str:
    text = normalize_text(value)
    if not text:
        return ""
    m = re.fullmatch(r"(\d+)", text)
    if m:
        return f"Actividad SGI [{m.group(1)}]"
    m = re.fullmatch(r"Actividad\s+SGI\s*\[(\d+)\]", text, flags=re.IGNORECASE)
    if m:
        return f"Actividad SGI [{m.group(1)}]"
    return text


def build_subactivity_title(general, specific) -> str:
    g = normalize_text(general)
    s = normalize_text(specific)
    if g and s:
        return f"{g} — {s}"
    return g or s


def normalize_estado_for_activity(estado: str, *, is_subactivity: bool) -> str:
    text = normalize_text(estado) or "PENDIENTE"
    if is_subactivity and normalize_key(text) == "liberado":
        return "COMPLETADA"
    return text


SPANISH_MONTHS = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "setiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}


def today_iso() -> str:
    return date.today().isoformat()


def cell_value(ws, row: int, idx: dict[str, int], header: str):
    col = idx.get(header)
    if not col:
        return None
    return ws.cell(row, col).value


def as_iso_date(value) -> str | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = normalize_text(value)
    if not text:
        return None

    # Ej.: "07/02/2026 12:49 (GMT-6)".
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", text)
    if m:
        try:
            d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
            return date(y, mo, d).isoformat()
        except Exception:
            pass

    # Ej.: "10 de junio de 2025 11:02" o ", 10 de junio de 202510 de junio de 2025 11:02".
    m = re.search(
        r"(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\s+de\s+(\d{4})",
        text,
        flags=re.IGNORECASE,
    )
    if m:
        try:
            d = int(m.group(1))
            mo = SPANISH_MONTHS[m.group(2).strip().lower()]
            y = int(m.group(3))
            return date(y, mo, d).isoformat()
        except Exception:
            pass

    text = re.sub(r"\(GMT[^\)]*\)", "", text, flags=re.IGNORECASE)
    text = text.replace("\\", "/").replace("-", "/")
    parts = [p for p in text.split("/") if p]
    if len(parts) >= 3:
        raw0 = re.sub(r"\D", "", parts[0])
        raw1 = re.sub(r"\D", "", parts[1])
        raw2 = re.sub(r"\D", "", parts[2])
        if raw0 and raw1 and raw2:
            # Try dd/mm/yyyy first.
            try:
                d, mo, y = int(raw0), int(raw1), int(raw2[:4])
                return date(y, mo, d).isoformat()
            except Exception:
                pass
            # Then yyyy/mm/dd.
            try:
                y, mo, d = int(raw0[:4]), int(raw1), int(raw2)
                return date(y, mo, d).isoformat()
            except Exception:
                pass
    return None


def as_decimal_text(value, default: str = "0.00") -> str:
    if value is None or value == "":
        return default
    text = normalize_text(value).replace(",", "")
    try:
        d = Decimal(text)
    except (InvalidOperation, ValueError):
        return default
    return f"{d:.2f}"


def pick_responsable_id(cur) -> str:
    cur.execute(
        """
        select id
        from usuarios_sistema
        where activo = true and rol = 'RESPONSABLE'
        order by created_at asc
        limit 1
        """
    )
    row = cur.fetchone()
    if not row:
        raise RuntimeError("No hay usuario activo con rol RESPONSABLE para asignar actividades.")
    return row[0]


def resolve_responsable_id(cur, responsable_text: str, fallback_id: str) -> str:
    value = normalize_text(responsable_text)
    if not value:
        return fallback_id

    # 1) Match by email.
    cur.execute(
        """
        select id
        from usuarios_sistema
        where activo = true
          and rol = 'RESPONSABLE'
          and lower(email_login) = lower(%s)
        limit 1
        """,
        (value,),
    )
    row = cur.fetchone()
    if row:
        return row[0]

    # 2) Match by "Nombre Apellido".
    cur.execute(
        """
        select id
        from usuarios_sistema
        where activo = true
          and rol = 'RESPONSABLE'
          and lower(trim(nombre || ' ' || apellido)) = lower(%s)
        limit 1
        """,
        (value,),
    )
    row = cur.fetchone()
    if row:
        return row[0]

    # 3) Match when the Excel cell has only name or only last name.
    cur.execute(
        """
        select id
        from usuarios_sistema
        where activo = true
          and rol = 'RESPONSABLE'
          and (lower(nombre) = lower(%s) or lower(apellido) = lower(%s))
        order by created_at asc
        limit 1
        """,
        (value, value),
    )
    row = cur.fetchone()
    if row:
        return row[0]

    return fallback_id


def ensure_company(cur, empresa_nombre: str) -> str:
    cur.execute(
        """
        select id
        from empresas
        where lower(razon_social) = lower(%s)
           or lower(coalesce(nombre_comercial, '')) = lower(%s)
        limit 1
        """,
        (empresa_nombre, empresa_nombre),
    )
    found = cur.fetchone()
    if found:
        return found[0]

    cur.execute(
        """
        insert into empresas (
            razon_social,
            nombre_comercial,
            rfc_identificacion_fiscal,
            sector_industrial,
            condiciones_pago_dias,
            moneda_base,
            id_socio_responsable,
            id_empresa_matriz,
            estatus_cliente
        ) values (%s, %s, null, null, 30, 'MXN', null, null, 'ACTIVO')
        returning id
        """,
        (empresa_nombre, empresa_nombre),
    )
    return cur.fetchone()[0]


def ensure_project(
    cur,
    project_name: str,
    company_id: str,
    fecha_inicio: str,
    fecha_fin: str,
    horas_planeadas_base: str,
) -> str:
    cur.execute(
        """
        select id
        from proyectos
        where lower(btrim(nombre_proyecto)) = lower(btrim(%s))
        limit 1
        """,
        (project_name,),
    )
    found = cur.fetchone()
    if found:
        return found[0]

    cur.execute(
        """
        insert into proyectos (
            id_empresa,
            folio_proyecto,
            nombre_proyecto,
            id_supervisor_asignado,
            estado,
            tipo_facturacion,
            presupuesto_venta,
            moneda_presupuesto,
            horas_planeadas_base,
            fecha_inicio,
            fecha_fin_plan
        ) values (
            %s, null, %s, null, 'PLANIFICADO',
            'HORA_HOMBRE', 0, 'MXN', %s, %s, %s
        )
        returning id
        """,
        (company_id, project_name, horas_planeadas_base, fecha_inicio, fecha_fin),
    )
    return cur.fetchone()[0]


def upsert_activity(
    cur,
    *,
    id_empresa: str,
    id_proyecto: str,
    id_actividad_padre: str | None,
    titulo: str,
    descripcion: str | None,
    id_responsable: str,
    estado: str,
    horas: str,
    fecha_inicio: str,
    fecha_revision: str | None,
    fecha_fin: str | None,
) -> str:
    cur.execute(
        """
        select id
        from actividades
        where id_empresa = %s
          and id_proyecto = %s
          and coalesce(id_actividad_padre::text, '') = coalesce(%s::text, '')
          and lower(titulo) = lower(%s)
          and activo = true
        limit 1
        """,
        (id_empresa, id_proyecto, id_actividad_padre, titulo),
    )
    found = cur.fetchone()
    if found:
        cur.execute(
            """
            update actividades
            set
                descripcion = coalesce(%s, descripcion),
                estado = %s,
                duracion_estimada_horas = %s,
                inicio_planeado = %s,
                revision_desde = %s,
                revision_hasta = %s,
                id_responsable = %s,
                responsables_ids = %s
            where id = %s
            """,
            (
                descripcion,
                estado,
                horas,
                fecha_inicio,
                fecha_revision,
                fecha_fin,
                id_responsable,
                [id_responsable],
                found[0],
            ),
        )
        return found[0]

    cur.execute(
        """
        insert into actividades (
            id_empresa,
            id_proyecto,
            id_actividad_base_proyecto,
            id_actividad_padre,
            titulo,
            descripcion,
            id_responsable,
            id_supervisor_asignador,
            auto_asignada,
            duracion_estimada_horas,
            horas_capacitadas_empresa,
            horas_capacitadas_actividad,
            inicio_planeado,
            revision_desde,
            revision_hasta,
            fecha_inicio_real,
            estado,
            area,
            responsables_ids,
            supervisores_ids,
            costo_estimado,
            presupuesto_disponible_manual,
            activo
        ) values (
            %s, %s, null, %s, %s, %s, %s, null, false,
            %s, 0, 0, %s, %s, %s, null, %s, null,
            %s, '{}', null, null, true
        )
        returning id
        """,
        (
            id_empresa,
            id_proyecto,
            id_actividad_padre,
            titulo,
            descripcion,
            id_responsable,
            horas,
            fecha_inicio,
            fecha_revision,
            fecha_fin,
            estado,
            [id_responsable],
        ),
    )
    return cur.fetchone()[0]


def main() -> None:
    wb = load_workbook(EXCEL_PATH, data_only=True)
    ws = wb["Hoja1"]

    scan_col_limit = min(ws.max_column, MAX_SCAN_COL)
    headers = [ws.cell(1, c).value for c in range(1, scan_col_limit + 1)]
    idx = {normalize_text(h): i + 1 for i, h in enumerate(headers) if h}

    required = [
        "Empresa",
        "Proyectos SGI",
        "Actividad General",
        "Asignación act. SGI",
        "Estado",
        "Fecha de inicio",
        "Fecha revision",
        "Fecha de liberación",
        "Hrs SGI General",
    ]
    missing = [c for c in required if c not in idx]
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
        "rows_loaded": 0,
        "companies_created": 0,
        "projects_created": 0,
        "general_activities_upserted": 0,
        "subactivities_upserted": 0,
        "rows_skipped": 0,
        "responsables_from_excel": 0,
        "responsables_fallback": 0,
    }

    company_ids_seen = set()
    project_ids_seen = set()
    last_project_by_company: dict[str, str] = {}
    last_sgi_by_company: dict[str, str] = {}
    last_sgi_by_company_project: dict[tuple[str, str], str] = {}

    with psycopg.connect(conn_str) as conn:
        with conn.cursor() as cur:
            responsable_default_id = pick_responsable_id(cur)
            parent_by_key: dict[tuple[str, str, str], str] = {}

            for row in range(2, ws.max_row + 1):
                stats["rows_scanned"] += 1

                empresa = normalize_text(cell_value(ws, row, idx, "Empresa"))
                proyecto_raw = normalize_project_name(
                    cell_value(ws, row, idx, "Proyectos SGI")
                )
                actividad_raw = normalize_sgi_title(
                    cell_value(ws, row, idx, "Asignación act. SGI")
                )
                subactividad = build_subactivity_title(
                    cell_value(ws, row, idx, "Actividad General"),
                    cell_value(ws, row, idx, "Actividad Específica"),
                )
                estado_excel = normalize_text(cell_value(ws, row, idx, "Estado")) or "PENDIENTE"
                responsable_excel = normalize_text(cell_value(ws, row, idx, "Responsable"))
                empresa_key = normalize_key(empresa)
                if proyecto_raw:
                    proyecto = proyecto_raw
                    last_project_by_company[empresa_key] = proyecto_raw
                else:
                    proyecto = last_project_by_company.get(empresa_key, "")
                if actividad_raw:
                    actividad = actividad_raw
                    last_sgi_by_company[empresa_key] = actividad_raw
                    if proyecto:
                        last_sgi_by_company_project[(empresa_key, normalize_key(proyecto))] = (
                            actividad_raw
                        )
                else:
                    actividad = (
                        last_sgi_by_company_project.get(
                            (empresa_key, normalize_key(proyecto))
                        )
                        or last_sgi_by_company.get(empresa_key, "")
                    )
                fecha_inicio = (
                    as_iso_date(cell_value(ws, row, idx, "Fecha de inicio"))
                    or today_iso()
                )
                fecha_revision = (
                    as_iso_date(cell_value(ws, row, idx, "Fecha revision"))
                    or fecha_inicio
                )
                fecha_fin = (
                    as_iso_date(cell_value(ws, row, idx, "Fecha de liberación"))
                    or today_iso()
                )
                hrs = as_decimal_text(cell_value(ws, row, idx, "Hrs SGI General"), "0.00")

                if not empresa or not proyecto or not actividad or not subactividad:
                    stats["rows_skipped"] += 1
                    continue

                responsable_id = resolve_responsable_id(
                    cur, responsable_excel, responsable_default_id
                )
                if responsable_id == responsable_default_id:
                    stats["responsables_fallback"] += 1
                else:
                    stats["responsables_from_excel"] += 1

                company_id = ensure_company(cur, empresa)
                if company_id not in company_ids_seen:
                    company_ids_seen.add(company_id)
                    cur.execute("select 1 from empresas where id = %s and created_at > now() - interval '5 minutes'", (company_id,))
                    if cur.fetchone():
                        stats["companies_created"] += 1

                project_id = ensure_project(
                    cur,
                    project_name=proyecto,
                    company_id=company_id,
                    fecha_inicio=fecha_inicio,
                    fecha_fin=fecha_fin,
                    horas_planeadas_base=hrs,
                )
                if project_id not in project_ids_seen:
                    project_ids_seen.add(project_id)
                    cur.execute("select 1 from proyectos where id = %s and created_at > now() - interval '5 minutes'", (project_id,))
                    if cur.fetchone():
                        stats["projects_created"] += 1

                general_key = (company_id, project_id, normalize_key(actividad))
                if general_key in parent_by_key:
                    parent_id = parent_by_key[general_key]
                else:
                    parent_id = upsert_activity(
                        cur,
                        id_empresa=company_id,
                        id_proyecto=project_id,
                        id_actividad_padre=None,
                        titulo=actividad,
                        descripcion=actividad,
                        id_responsable=responsable_id,
                        estado=normalize_estado_for_activity(
                            estado_excel, is_subactivity=False
                        ),
                        horas=hrs,
                        fecha_inicio=fecha_inicio,
                        fecha_revision=fecha_revision,
                        fecha_fin=fecha_fin,
                    )
                    parent_by_key[general_key] = parent_id
                    stats["general_activities_upserted"] += 1

                # Mapeo solicitado: "actividad general" del Excel -> subactividad en CRM.
                # Aquí usamos columna "Actividad General" como subactividad hija de la actividad.
                if subactividad:
                    upsert_activity(
                        cur,
                        id_empresa=company_id,
                        id_proyecto=project_id,
                        id_actividad_padre=parent_id,
                        titulo=subactividad,
                        descripcion=subactividad,
                        id_responsable=responsable_id,
                        estado=normalize_estado_for_activity(
                            estado_excel, is_subactivity=True
                        ),
                        horas=hrs,
                        fecha_inicio=fecha_inicio,
                        fecha_revision=fecha_revision,
                        fecha_fin=fecha_fin,
                    )
                    stats["subactivities_upserted"] += 1

                stats["rows_loaded"] += 1

        conn.commit()

    print("Importación completada.")
    for k, v in stats.items():
        print(f"- {k}: {v}")


if __name__ == "__main__":
    main()
