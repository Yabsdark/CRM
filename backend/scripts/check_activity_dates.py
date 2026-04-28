import psycopg


def main() -> None:
    conn = psycopg.connect(
        "host=localhost port=5433 dbname=erp_crm user=postgres password=postgres"
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                select
                  id,
                  titulo,
                  inicio_planeado::text,
                  revision_desde::text,
                  revision_hasta::text,
                  updated_at::text
                from actividades
                where titulo like 'Actividad SGI [%'
                order by updated_at desc
                limit 30
                """
            )
            rows = cur.fetchall()
            print(f"rows={len(rows)}")
            for r in rows:
                print(r)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
