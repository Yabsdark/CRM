-- Migración manual: columna para ayuda contextual (modelo FED–SIGD).
-- Ejecutar en PostgreSQL antes de desactivar TYPEORM_SYNC en producción.
ALTER TABLE people_eval_criteria
  ADD COLUMN IF NOT EXISTS texto_ayuda text NULL;

COMMENT ON COLUMN people_eval_criteria.texto_ayuda IS 'Evidencia / interpretación por criterio; plantillas antiguas pueden ser NULL.';
