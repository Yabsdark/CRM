# Runbook De Backups Y Restauración

## Objetivo

Definir un flujo mínimo y auditable para backups y restauraciones del ERP/CRM en producción.

## Variables Relevantes

- `ADMIN_ALLOW_JOB_EXECUTION`
- `ADMIN_BACKUP_COMMAND`
- `ADMIN_RESTORE_COMMAND`
- `BACKUP_RETENTION_DAYS`
- `BACKUP_STORAGE_PATH`
- `TYPEORM_SYNC=false`

## Política Recomendada

- Backup diario completo.
- Retención mínima de 14 días.
- Al menos una copia fuera del servidor principal.
- Prueba de restauración en entorno aislado al menos una vez por mes.

## Ejecución Manual

### Backup

```bash
cd backend
npm run ops:backup
```

### Restore

```bash
cd backend
npm run ops:restore -- backup-2026-05-25.sql.gz
```

## Flujo Desde La Aplicación

1. Administración solicita backup o restore desde el panel.
2. El backend registra `BackupJob` o `RestoreJob`.
3. Si `ADMIN_ALLOW_JOB_EXECUTION=true`, el servidor intenta ejecutar el comando configurado.
4. El resultado queda auditado en eventos de seguridad.

## Controles Mínimos

- Solo `SUPERADMIN` puede solicitar restore.
- Restore requiere confirmación explícita.
- Toda acción queda en bitácora.
- Healthcheck `/api/v1/health/ready` debe responder correctamente antes y después de mantenimiento.

## Respuesta Ante Incidente

1. Congelar cambios.
2. Identificar backup objetivo.
3. Ejecutar restore en entorno aislado primero.
4. Validar integridad básica.
5. Ejecutar restore productivo solo con aprobación administrativa.
6. Documentar hora, actor, referencia restaurada y resultado.
