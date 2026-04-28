import psycopg


def main() -> None:
    conn = psycopg.connect(
        "host=localhost port=5433 dbname=erp_crm user=postgres password=postgres"
    )
    try:
        with conn.cursor() as cur:
            # 1) revision_desde vacía -> usar inicio_planeado.
            cur.execute(
                """
                update actividades
                set revision_desde = inicio_planeado
                where activo = true
                  and titulo like 'Actividad SGI [%'
                  and revision_desde is null
                  and inicio_planeado is not null
                returning id
                """
            )
            updated_revision = cur.rowcount

            # 2) revision_hasta vacía -> usar revision_desde (ya corregida) o inicio_planeado.
            cur.execute(
                """
                update actividades
                set revision_hasta = coalesce(revision_desde, inicio_planeado)
                where activo = true
                  and titulo like 'Actividad SGI [%'
                  and revision_hasta is null
                  and coalesce(revision_desde, inicio_planeado) is not null
                returning id
                """
            )
            updated_due = cur.rowcount

            # 3) Conteo final para validar.
            cur.execute(
                """
                select
                  count(*) filter (where revision_desde is null) as sin_revision,
                  count(*) filter (where revision_hasta is null) as sin_vence,
                  count(*) as total
                from actividades
                where activo = true
                  and titulo like 'Actividad SGI [%'
                """
            )
            sin_revision, sin_vence, total = cur.fetchone()

        conn.commit()
        print(f"updated_revision_desde={updated_revision}")
        print(f"updated_revision_hasta={updated_due}")
        print(f"final_total={total}")
        print(f"final_sin_revision={sin_revision}")
        print(f"final_sin_vence={sin_vence}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
