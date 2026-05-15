-- One-time fix when Nest/TypeORM synchronize fails with:
--   QueryFailedError: la columna «periodo_mes» de la relación «people_eval_assignments» contiene valores null
--   (PostgreSQL 23502 on ALTER TABLE ... ADD periodo_mes date NOT NULL)
--
-- Cause: existing rows in people_eval_assignments; NOT NULL cannot be added in one step.
-- Prefer run from backend (uses .env, no psql):
--   npm run db:fix-periodo-mes
--
-- psql example:
--   psql "$DATABASE_URL" -f backend/scripts/fix_people_eval_assignments_periodo_mes.sql

BEGIN;

ALTER TABLE people_eval_assignments
  ADD COLUMN IF NOT EXISTS periodo_mes date;

UPDATE people_eval_assignments a
SET periodo_mes = date_trunc('month', COALESCE(c.fecha_inicio::timestamp, a.created_at))::date
FROM people_eval_cycles c
WHERE a.id_ciclo = c.id
  AND a.periodo_mes IS NULL;

UPDATE people_eval_assignments
SET periodo_mes = date_trunc('month', created_at)::date
WHERE periodo_mes IS NULL;

ALTER TABLE people_eval_assignments
  ALTER COLUMN periodo_mes SET NOT NULL;

COMMIT;
