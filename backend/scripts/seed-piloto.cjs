/**
 * Seed de demo para piloto (despacho / auditoría).
 * Uso: desde backend/ → npm run db:seed
 * Fuerza recreación: SEED_FORCE=1 npm run db:seed
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcrypt');

const PILOTO_PASSWORD = 'Piloto123!';
const ADMIN_EMAIL = 'admin@piloto.local';

function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) {
    console.warn(
      '[seed] No se encontró .env; se usan defaults (localhost/5433/erp_crm).',
    );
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

function dbClient() {
  return new Client({
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5433', 10),
    user: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    database: process.env.DATABASE_NAME || 'erp_crm',
  });
}

async function wipePiloto(client) {
  console.log('[seed] SEED_FORCE=1 — limpiando datos @piloto.local ...');
  await client.query(`
    DELETE FROM registro_tiempo_actividad
    WHERE id_usuario IN (
      SELECT id FROM usuarios_sistema WHERE email_login LIKE '%@piloto.local'
    )
    OR id_actividad IN (
      SELECT a.id FROM actividades a
      JOIN empresas e ON e.id = a.id_empresa
      WHERE e.rfc_identificacion_fiscal = 'CDN010101ABC'
         OR e.razon_social = 'Constructora del Norte SA de CV'
    )
  `);
  await client.query(`
    DELETE FROM actividades
    WHERE id_empresa IN (
      SELECT id FROM empresas
      WHERE rfc_identificacion_fiscal = 'CDN010101ABC'
         OR razon_social = 'Constructora del Norte SA de CV'
    )
  `);
  await client.query(`
    DELETE FROM proyectos
    WHERE id_empresa IN (
      SELECT id FROM empresas
      WHERE rfc_identificacion_fiscal = 'CDN010101ABC'
         OR razon_social = 'Constructora del Norte SA de CV'
    )
  `);
  await client.query(`
    DELETE FROM empresas
    WHERE rfc_identificacion_fiscal = 'CDN010101ABC'
       OR razon_social = 'Constructora del Norte SA de CV'
  `);
  await client.query(`
    DELETE FROM supervisor_responsables
    WHERE id_supervisor IN (
      SELECT id FROM usuarios_sistema WHERE email_login LIKE '%@piloto.local'
    )
    OR id_responsable IN (
      SELECT id FROM usuarios_sistema WHERE email_login LIKE '%@piloto.local'
    )
  `);
  await client.query(`
    DELETE FROM usuarios_sistema WHERE email_login LIKE '%@piloto.local'
  `);
}

async function insertUser(client, u, passwordHash) {
  const r = await client.query(
    `INSERT INTO usuarios_sistema
      (email_login, password_hash, nombre, apellido, rol, activo, tarifa_honorarios_hora, area)
     VALUES ($1, $2, $3, $4, $5, true, $6, $7)
     RETURNING id`,
    [
      u.email,
      passwordHash,
      u.nombre,
      u.apellido,
      u.rol,
      u.tarifa,
      u.area,
    ],
  );
  return r.rows[0].id;
}

async function main() {
  loadEnvFile();
  const force = process.env.SEED_FORCE === '1' || process.env.SEED_FORCE === 'true';
  const client = dbClient();
  await client.connect();

  try {
    const existing = await client.query(
      `SELECT id FROM usuarios_sistema WHERE email_login = $1 LIMIT 1`,
      [ADMIN_EMAIL],
    );

    if (existing.rows.length > 0 && !force) {
      console.log('[seed] Ya existe admin@piloto.local — seed omitida (idempotente).');
      console.log('[seed] Para recrear: SEED_FORCE=1 npm run db:seed');
      printLogins();
      return;
    }

    await client.query('BEGIN');

    if (force && existing.rows.length > 0) {
      await wipePiloto(client);
    }

    const passwordHash = await bcrypt.hash(PILOTO_PASSWORD, 10);

    const adminId = await insertUser(
      client,
      {
        email: ADMIN_EMAIL,
        nombre: 'Ana',
        apellido: 'Admin',
        rol: 'SUPERADMIN',
        tarifa: null,
        area: 'Dirección',
      },
      passwordHash,
    );
    const direccionId = await insertUser(
      client,
      {
        email: 'direccion@piloto.local',
        nombre: 'Diego',
        apellido: 'Mendoza',
        rol: 'DIRECCION',
        tarifa: '850.00',
        area: 'Dirección',
      },
      passwordHash,
    );
    const supervisorId = await insertUser(
      client,
      {
        email: 'supervisor@piloto.local',
        nombre: 'Sofía',
        apellido: 'Ruiz',
        rol: 'SUPERVISOR',
        tarifa: '650.00',
        area: 'Auditoría',
      },
      passwordHash,
    );
    const resp1Id = await insertUser(
      client,
      {
        email: 'responsable1@piloto.local',
        nombre: 'Luis',
        apellido: 'García',
        rol: 'RESPONSABLE',
        tarifa: '420.00',
        area: 'Auditoría',
      },
      passwordHash,
    );
    const resp2Id = await insertUser(
      client,
      {
        email: 'responsable2@piloto.local',
        nombre: 'María',
        apellido: 'López',
        rol: 'RESPONSABLE',
        tarifa: '400.00',
        area: 'Fiscal',
      },
      passwordHash,
    );

    await client.query(
      `INSERT INTO supervisor_responsables (id_supervisor, id_responsable)
       VALUES ($1, $2), ($1, $3)`,
      [supervisorId, resp1Id, resp2Id],
    );

    const company = await client.query(
      `INSERT INTO empresas
        (razon_social, nombre_comercial, rfc_identificacion_fiscal, sector_industrial,
         condiciones_pago_dias, moneda_base, id_socio_responsable, estatus_cliente)
       VALUES
        ('Constructora del Norte SA de CV', 'CDN Construcciones', 'CDN010101ABC',
         'Construcción', 30, 'MXN', $1, 'ACTIVO')
       RETURNING id`,
      [direccionId],
    );
    const companyId = company.rows[0].id;

    const project = await client.query(
      `INSERT INTO proyectos
        (id_empresa, folio_proyecto, nombre_proyecto, id_supervisor_asignado, estado,
         tipo_facturacion, presupuesto_venta, moneda_presupuesto, horas_planeadas_base,
         fecha_inicio, fecha_fin_plan)
       VALUES
        ($1, 'AUD-2026-001', 'Auditoría financiera 2026', $2, 'EN_CURSO',
         'FIJO', 185000.00, 'MXN', 160.00, '2026-01-15', '2026-06-30')
       RETURNING id`,
      [companyId, supervisorId],
    );
    const projectId = project.rows[0].id;

    async function insertActividad(row) {
      const r = await client.query(
        `INSERT INTO actividades
          (id_empresa, id_proyecto, id_actividad_padre, titulo, descripcion,
           id_responsable, id_supervisor_asignador, duracion_estimada_horas,
           inicio_planeado, revision_desde, revision_hasta, estado, prioridad, area,
           responsables_ids, supervisores_ids)
         VALUES
          ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id`,
        [
          companyId,
          projectId,
          row.padre || null,
          row.titulo,
          row.descripcion || null,
          row.responsable,
          supervisorId,
          row.horas,
          row.inicio,
          row.revDesde || null,
          row.revHasta || null,
          row.estado,
          row.prioridad || null,
          row.area || 'AUDITORIA',
          [row.responsable],
          [supervisorId],
        ],
      );
      return r.rows[0].id;
    }

    const act1 = await insertActividad({
      titulo: 'Planeación y alcance de auditoría',
      descripcion: 'Definir alcance, materialidad y riesgos preliminares.',
      responsable: resp1Id,
      horas: 16,
      inicio: '2026-01-20',
      revDesde: '2026-01-20',
      revHasta: '2026-02-05',
      estado: 'COMPLETADA',
    });
    await insertActividad({
      padre: act1,
      titulo: 'Carta de encargo y kickoff',
      descripcion: 'Reunión de inicio con dirección del cliente.',
      responsable: resp1Id,
      horas: 4,
      inicio: '2026-01-20',
      revHasta: '2026-01-25',
      estado: 'COMPLETADA',
      prioridad: 'ALTA',
    });
    await insertActividad({
      padre: act1,
      titulo: 'Matriz de riesgos preliminares',
      responsable: resp2Id,
      horas: 8,
      inicio: '2026-01-22',
      revHasta: '2026-02-05',
      estado: 'COMPLETADA',
      prioridad: 'MEDIA',
    });

    const act2 = await insertActividad({
      titulo: 'Revisión de estados financieros',
      descripcion: 'Análisis de balance, resultados y flujos.',
      responsable: resp1Id,
      horas: 40,
      inicio: '2026-02-10',
      revDesde: '2026-02-10',
      revHasta: '2026-03-15',
      estado: 'EN_PROGRESO',
    });
    const subIva = await insertActividad({
      padre: act2,
      titulo: 'Validar IVA acreditable',
      descripcion: 'Conciliación de IVA vs. facturas y declaraciones.',
      responsable: resp2Id,
      horas: 12,
      inicio: '2026-02-12',
      revHasta: '2026-02-28',
      estado: 'EN_PROGRESO',
      prioridad: 'ALTA',
      area: 'FISCAL',
    });
    const subCxC = await insertActividad({
      padre: act2,
      titulo: 'Circularización de cuentas por cobrar',
      responsable: resp1Id,
      horas: 10,
      inicio: '2026-02-15',
      revHasta: '2026-03-10',
      estado: 'PENDIENTE',
      prioridad: 'MEDIA',
    });

    const act3 = await insertActividad({
      titulo: 'Control interno y pruebas sustantivas',
      descripcion: 'Walkthroughs y pruebas de controles clave.',
      responsable: resp1Id,
      horas: 48,
      inicio: '2026-03-01',
      revDesde: '2026-03-01',
      revHasta: '2026-04-30',
      estado: 'PENDIENTE',
    });
    await insertActividad({
      padre: act3,
      titulo: 'Walkthrough ciclo de compras',
      responsable: resp2Id,
      horas: 8,
      inicio: '2026-03-05',
      revHasta: '2026-03-20',
      estado: 'PENDIENTE',
      prioridad: 'ALTA',
    });

    const act4 = await insertActividad({
      titulo: 'Informe y cierre de auditoría',
      descripcion: 'Borrador de dictamen, hallazgos y reunión de cierre.',
      responsable: supervisorId,
      horas: 24,
      inicio: '2026-05-01',
      revDesde: '2026-05-01',
      revHasta: '2026-06-15',
      estado: 'PENDIENTE',
    });
    await insertActividad({
      padre: act4,
      titulo: 'Borrador de hallazgos para dirección',
      responsable: resp1Id,
      horas: 10,
      inicio: '2026-05-10',
      revHasta: '2026-05-25',
      estado: 'PENDIENTE',
      prioridad: 'URGENTE',
    });

    // Horas de ejemplo (plan vs ejecutado)
    const hours = [
      {
        actividad: subIva,
        usuario: resp2Id,
        horas: 3.5,
        tarifa: 400,
        desc: 'Revisión de CFDI de proveedores enero-febrero',
        day: '2026-02-14',
      },
      {
        actividad: subIva,
        usuario: resp2Id,
        horas: 2,
        tarifa: 400,
        desc: 'Conciliación con declaración mensual de IVA',
        day: '2026-02-18',
      },
      {
        actividad: subCxC,
        usuario: resp1Id,
        horas: 1.5,
        tarifa: 420,
        desc: 'Preparación de cartas de circularización',
        day: '2026-02-20',
      },
    ];

    for (const h of hours) {
      const seconds = Math.round(h.horas * 3600);
      const inicio = new Date(`${h.day}T15:00:00.000Z`);
      const fin = new Date(inicio.getTime() + seconds * 1000);
      const costo = (h.horas * h.tarifa).toFixed(2);
      await client.query(
        `INSERT INTO registro_tiempo_actividad
          (id_actividad, id_usuario, inicio_at, fin_at, duracion_segundos,
           descripcion_trabajo, tarifa_hora_snapshot, costo_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          h.actividad,
          h.usuario,
          inicio.toISOString(),
          fin.toISOString(),
          seconds,
          h.desc,
          h.tarifa.toFixed(2),
          costo,
        ],
      );
    }

    await client.query('COMMIT');
    console.log('[seed] Demo de piloto creada correctamente.');
    console.log(`[seed] Empresa: Constructora del Norte SA de CV`);
    console.log(`[seed] Proyecto: Auditoría financiera 2026 (${projectId})`);
    console.log(`[seed] Usuarios: admin, dirección, supervisor, 2 responsables`);
    printLogins();
    void adminId;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
}

function printLogins() {
  console.log('');
  console.log('=== Logins de piloto (password: Piloto123!) ===');
  console.log('  admin@piloto.local          SUPERADMIN');
  console.log('  direccion@piloto.local      DIRECCION');
  console.log('  supervisor@piloto.local     SUPERVISOR');
  console.log('  responsable1@piloto.local   RESPONSABLE');
  console.log('  responsable2@piloto.local   RESPONSABLE');
  console.log('');
}

main().catch((err) => {
  console.error('[seed] ERROR:', err.message || err);
  process.exit(1);
});
