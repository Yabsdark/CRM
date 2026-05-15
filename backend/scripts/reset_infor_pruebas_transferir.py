from openpyxl import load_workbook
import psycopg
import re


EXCEL_PATH = r"C:\Users\Conalep2\Documents\Python programas\CRM\Informaicon\infor pruebas transferir.xlsx"
MAX_SCAN_COL = 128


def normalize_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_project_name(value) -> str:
    text = normalize_text(value)
    if not text:
        return ""
    text = re.sub(r"\([^)]*\)", " ", text)
    text = re.sub(r"\s+,", ",", text)
    text = re.sub(r",\s*,+", ",", text)
    text = re.sub(r"\s+", " ", text).strip(" ,")
    return text


def main() -> None:
    wb = load_workbook(EXCEL_PATH, data_only=True)
    ws = wb["Hoja1"]
    scan_col_limit = min(ws.max_column, MAX_SCAN_COL)
    headers = [ws.cell(1, c).value for c in range(1, scan_col_limit + 1)]
    idx = {normalize_text(h): i + 1 for i, h in enumerate(headers) if h}

    company_names = set()
    project_names = set()
    for row in range(2, ws.max_row + 1):
        empresa = normalize_text(ws.cell(row, idx.get("Empresa", 0)).value)
        proyecto = normalize_project_name(
            ws.cell(row, idx.get("Proyectos SGI", 0)).value
        )
        if empresa:
            company_names.add(empresa.lower())
        if proyecto:
            project_names.add(proyecto.lower())

    conn = psycopg.connect(
        "host=localhost port=5433 dbname=erp_crm user=postgres password=postgres"
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                select id, lower(razon_social), lower(coalesce(nombre_comercial, ''))
                from empresas
                """
            )
            company_ids = []
            for cid, rs, nc in cur.fetchall():
                if rs in company_names or nc in company_names:
                    company_ids.append(cid)

            project_ids = []
            if company_ids:
                cur.execute(
                    """
                    select id, lower(nombre_proyecto)
                    from proyectos
                    where id_empresa = any(%s)
                    """,
                    (company_ids,),
                )
                for pid, nombre in cur.fetchall():
                    if nombre in project_names:
                        project_ids.append(pid)

            deleted_acts = 0
            if project_ids:
                cur.execute(
                    """
                    delete from actividades
                    where id_proyecto = any(%s)
                    returning id
                    """,
                    (project_ids,),
                )
                deleted_acts += cur.rowcount

            if company_ids:
                cur.execute(
                    """
                    delete from actividades
                    where id_proyecto is null
                      and id_empresa = any(%s)
                      and titulo like 'Actividad SGI [%%'
                    returning id
                    """,
                    (company_ids,),
                )
                deleted_acts += cur.rowcount

            deleted_projects = 0
            if project_ids:
                cur.execute(
                    "delete from proyectos where id = any(%s) returning id",
                    (project_ids,),
                )
                deleted_projects = cur.rowcount

            deleted_companies = 0
            if company_ids:
                cur.execute(
                    """
                    delete from empresas e
                    where e.id = any(%s)
                      and not exists (select 1 from proyectos p where p.id_empresa = e.id)
                      and not exists (select 1 from contactos_empresa c where c.id_empresa = e.id)
                    returning e.id
                    """,
                    (company_ids,),
                )
                deleted_companies = cur.rowcount

        conn.commit()
        print(f"deleted_activities={deleted_acts}")
        print(f"deleted_projects={deleted_projects}")
        print(f"deleted_companies={deleted_companies}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
