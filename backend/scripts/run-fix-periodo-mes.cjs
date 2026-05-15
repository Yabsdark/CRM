/**
 * Aplica el arreglo de periodo_mes usando las mismas variables que Nest (.env en backend/).
 * Uso: desde la carpeta backend → npm run db:fix-periodo-mes
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) {
    console.warn('No se encontró .env en backend/; se usan valores por defecto como .env.example');
    return;
  }
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

async function main() {
  loadEnvFile();
  const client = new Client({
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5433', 10),
    user: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    database: process.env.DATABASE_NAME || 'erp_crm',
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'ALTER TABLE people_eval_assignments ADD COLUMN IF NOT EXISTS periodo_mes date',
    );
    await client.query(`
      UPDATE people_eval_assignments a
      SET periodo_mes = date_trunc('month', COALESCE(c.fecha_inicio::timestamp, a.created_at))::date
      FROM people_eval_cycles c
      WHERE a.id_ciclo = c.id
        AND a.periodo_mes IS NULL
    `);
    await client.query(`
      UPDATE people_eval_assignments
      SET periodo_mes = date_trunc('month', created_at)::date
      WHERE periodo_mes IS NULL
    `);
    await client.query(
      'ALTER TABLE people_eval_assignments ALTER COLUMN periodo_mes SET NOT NULL',
    );
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
  console.log('Listo: periodo_mes rellenado y NOT NULL en people_eval_assignments.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
