import psycopg


def main() -> None:
    conn = psycopg.connect(
        "host=localhost port=5433 dbname=erp_crm user=postgres password=postgres"
    )
    try:
        with conn.cursor() as cur:
            # Preview duplicate groups for SGI activities.
            cur.execute(
                """
                with grouped as (
                  select
                    id_empresa,
                    id_proyecto,
                    coalesce(id_actividad_padre::text, '') as padre,
                    lower(trim(titulo)) as titulo_key,
                    count(*) as total
                  from actividades
                  where titulo like 'Actividad SGI [%'
                  group by 1,2,3,4
                  having count(*) > 1
                )
                select coalesce(sum(total - 1), 0) from grouped
                """
            )
            to_disable = int(cur.fetchone()[0] or 0)
            print(f"duplicates_to_disable={to_disable}")

            # Disable older duplicates; keep newest by updated_at/created_at/id.
            cur.execute(
                """
                with ranked as (
                  select
                    id,
                    row_number() over (
                      partition by
                        id_empresa,
                        id_proyecto,
                        coalesce(id_actividad_padre::text, ''),
                        lower(trim(titulo))
                      order by updated_at desc, created_at desc, id desc
                    ) as rn
                  from actividades
                  where titulo like 'Actividad SGI [%'
                )
                update actividades a
                set
                  activo = false,
                  estado = 'DADA_BAJA'
                from ranked r
                where a.id = r.id
                  and r.rn > 1
                  and a.activo = true
                returning a.id, a.titulo
                """
            )
            changed = cur.fetchall()
            print(f"disabled_now={len(changed)}")

            cur.execute(
                """
                with grouped as (
                  select
                    id_empresa,
                    id_proyecto,
                    coalesce(id_actividad_padre::text, '') as padre,
                    lower(trim(titulo)) as titulo_key,
                    count(*) as total
                  from actividades
                  where titulo like 'Actividad SGI [%'
                    and activo = true
                  group by 1,2,3,4
                  having count(*) > 1
                )
                select coalesce(sum(total - 1), 0) from grouped
                """
            )
            remaining_active_dupes = int(cur.fetchone()[0] or 0)
            print(f"remaining_active_duplicates={remaining_active_dupes}")

        conn.commit()
    finally:
        conn.close()


if __name__ == "__main__":
    main()
