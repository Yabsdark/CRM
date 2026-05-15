-- Evaluaciones: periodo mensual, fechas de auditoría y baja lógica.
-- Revisar nombre del UNIQUE antiguo con: SELECT conname FROM pg_constraint WHERE conrelid = 'people_eval_assignments'::regclass AND contype = 'u';

ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS periodo_mes date NULL;
ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS fecha_evaluacion timestamptz NULL;
ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS respuestas_modificadas_at timestamptz NULL;
ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS activo boolean NULL;
ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS fecha_baja timestamptz NULL;
ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS motivo_baja varchar(500) NULL;

UPDATE people_eval_assignments
SET periodo_mes = date_trunc('month', created_at AT TIME ZONE 'UTC')::date
WHERE periodo_mes IS NULL;

UPDATE people_eval_assignments SET activo = true WHERE activo IS NULL;

ALTER TABLE people_eval_assignments ALTER COLUMN periodo_mes SET NOT NULL;
ALTER TABLE people_eval_assignments ALTER COLUMN activo SET NOT NULL;
ALTER TABLE people_eval_assignments ALTER COLUMN activo SET DEFAULT true;

-- Eliminar unique de tres columnas (ajustar nombre si falla el DROP).
ALTER TABLE people_eval_assignments DROP CONSTRAINT IF EXISTS "UQ_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f";
ALTER TABLE people_eval_assignments DROP CONSTRAINT IF EXISTS people_eval_assignments_id_ciclo_id_evaluador_id_evaluado_key;

ALTER TABLE people_eval_assignments
  ADD CONSTRAINT people_eval_assignments_ciclo_eval_periodo_key
  UNIQUE (id_ciclo, id_evaluador, id_evaluado, periodo_mes);
