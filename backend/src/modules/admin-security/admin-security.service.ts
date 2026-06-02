import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { exec as execCb } from 'child_process';
import { promisify } from 'util';
import { Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { RequestBackupDto, RequestRestoreDto } from './dto/admin-security.dto';
import { BackupJob } from './entities/backup-job.entity';
import { RestoreJob } from './entities/restore-job.entity';
import { SecurityAuditEvent } from './entities/security-audit-event.entity';

const exec = promisify(execCb);

type RecordEventInput = {
  category: string;
  action: string;
  actorUserId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  severity?: string;
  metadata?: Record<string, unknown> | null;
};

@Injectable()
export class AdminSecurityService {
  constructor(
    @InjectRepository(SecurityAuditEvent)
    private readonly auditRepo: Repository<SecurityAuditEvent>,
    @InjectRepository(BackupJob)
    private readonly backupRepo: Repository<BackupJob>,
    @InjectRepository(RestoreJob)
    private readonly restoreRepo: Repository<RestoreJob>,
  ) {}

  async recordEvent(input: RecordEventInput) {
    const event = this.auditRepo.create({
      category: input.category,
      action: input.action,
      actorUserId: input.actorUserId ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      severity: input.severity ?? 'info',
      metadata: input.metadata ?? null,
    });
    return this.auditRepo.save(event);
  }

  async listEvents(limit = 100) {
    return this.auditRepo.find({
      relations: ['actorUser'],
      order: { createdAt: 'DESC' },
      take: Math.max(1, Math.min(limit, 200)),
    });
  }

  async listBackups(limit = 50) {
    return this.backupRepo.find({
      relations: ['requestedByUser'],
      order: { createdAt: 'DESC' },
      take: Math.max(1, Math.min(limit, 100)),
    });
  }

  async listRestores(limit = 50) {
    return this.restoreRepo.find({
      relations: ['requestedByUser'],
      order: { createdAt: 'DESC' },
      take: Math.max(1, Math.min(limit, 100)),
    });
  }

  async getSummary() {
    const [lastBackup, lastRestore, lastEvents, totalEvents] = await Promise.all([
      this.backupRepo.findOne({
        relations: ['requestedByUser'],
        order: { createdAt: 'DESC' },
      }),
      this.restoreRepo.findOne({
        relations: ['requestedByUser'],
        order: { createdAt: 'DESC' },
      }),
      this.auditRepo.find({
        relations: ['actorUser'],
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.auditRepo.count(),
    ]);
    return {
      counts: {
        auditEvents: totalEvents,
        backups: await this.backupRepo.count(),
        restores: await this.restoreRepo.count(),
      },
      lastBackup,
      lastRestore,
      recentEvents: lastEvents,
    };
  }

  async requestBackup(user: User, dto: RequestBackupDto) {
    const kind = dto.kind ?? 'FULL';
    const job = await this.backupRepo.save(
      this.backupRepo.create({
        kind,
        status: 'PENDING_MANUAL',
        requestedByUserId: user.id,
        metadata: {
          executionEnabled: process.env.ADMIN_ALLOW_JOB_EXECUTION === 'true',
        },
      }),
    );
    await this.recordEvent({
      category: 'backup',
      action: 'backup.requested',
      actorUserId: user.id,
      entityType: 'BackupJob',
      entityId: job.id,
      severity: 'warning',
      metadata: { kind },
    });
    return this.tryExecuteBackup(job.id);
  }

  async requestRestore(user: User, dto: RequestRestoreDto) {
    const job = await this.restoreRepo.save(
      this.restoreRepo.create({
        status: 'PENDING_REVIEW',
        requestedByUserId: user.id,
        targetReference: dto.targetReference.trim(),
        metadata: {
          executionEnabled: process.env.ADMIN_ALLOW_JOB_EXECUTION === 'true',
        },
      }),
    );
    await this.recordEvent({
      category: 'restore',
      action: 'restore.requested',
      actorUserId: user.id,
      entityType: 'RestoreJob',
      entityId: job.id,
      severity: 'warning',
      metadata: { targetReference: job.targetReference },
    });
    return this.tryExecuteRestore(job.id);
  }

  private async tryExecuteBackup(jobId: string) {
    const job = await this.backupRepo.findOne({ where: { id: jobId } });
    if (!job) return null;
    const command = process.env.ADMIN_BACKUP_COMMAND?.trim();
    const enabled = process.env.ADMIN_ALLOW_JOB_EXECUTION === 'true';
    if (!enabled || !command) {
      job.resultMessage =
        'Solicitud registrada. Configura ADMIN_ALLOW_JOB_EXECUTION=true y ADMIN_BACKUP_COMMAND para ejecución automática.';
      return this.backupRepo.save(job);
    }

    job.status = 'RUNNING';
    job.startedAt = new Date();
    await this.backupRepo.save(job);
    try {
      const { stdout, stderr } = await exec(command, { timeout: 15 * 60 * 1000 });
      job.status = 'SUCCESS';
      job.finishedAt = new Date();
      job.resultMessage = [stdout?.trim(), stderr?.trim()].filter(Boolean).join('\n').slice(0, 4000) || 'Backup ejecutado correctamente.';
      await this.recordEvent({
        category: 'backup',
        action: 'backup.executed',
        actorUserId: job.requestedByUserId,
        entityType: 'BackupJob',
        entityId: job.id,
        severity: 'info',
      });
    } catch (error) {
      job.status = 'FAILED';
      job.finishedAt = new Date();
      job.resultMessage =
        error instanceof Error ? error.message : 'Falló la ejecución del backup';
      await this.recordEvent({
        category: 'backup',
        action: 'backup.failed',
        actorUserId: job.requestedByUserId,
        entityType: 'BackupJob',
        entityId: job.id,
        severity: 'critical',
        metadata: { message: job.resultMessage },
      });
    }
    return this.backupRepo.save(job);
  }

  private async tryExecuteRestore(jobId: string) {
    const job = await this.restoreRepo.findOne({ where: { id: jobId } });
    if (!job) return null;
    const commandTemplate = process.env.ADMIN_RESTORE_COMMAND?.trim();
    const enabled = process.env.ADMIN_ALLOW_JOB_EXECUTION === 'true';
    if (!enabled || !commandTemplate) {
      job.resultMessage =
        'Solicitud registrada. La restauración queda pendiente hasta configurar ADMIN_ALLOW_JOB_EXECUTION y ADMIN_RESTORE_COMMAND.';
      return this.restoreRepo.save(job);
    }

    const safeTarget = job.targetReference.replace(/[^a-zA-Z0-9._\-:/]/g, '');
    const command = commandTemplate.replace(/\{\{TARGET\}\}/g, safeTarget);
    job.status = 'RUNNING';
    job.startedAt = new Date();
    await this.restoreRepo.save(job);
    try {
      const { stdout, stderr } = await exec(command, { timeout: 30 * 60 * 1000 });
      job.status = 'SUCCESS';
      job.finishedAt = new Date();
      job.resultMessage = [stdout?.trim(), stderr?.trim()].filter(Boolean).join('\n').slice(0, 4000) || 'Restore ejecutado correctamente.';
      await this.recordEvent({
        category: 'restore',
        action: 'restore.executed',
        actorUserId: job.requestedByUserId,
        entityType: 'RestoreJob',
        entityId: job.id,
        severity: 'warning',
        metadata: { targetReference: job.targetReference },
      });
    } catch (error) {
      job.status = 'FAILED';
      job.finishedAt = new Date();
      job.resultMessage =
        error instanceof Error ? error.message : 'Falló la ejecución del restore';
      await this.recordEvent({
        category: 'restore',
        action: 'restore.failed',
        actorUserId: job.requestedByUserId,
        entityType: 'RestoreJob',
        entityId: job.id,
        severity: 'critical',
        metadata: { message: job.resultMessage },
      });
    }
    return this.restoreRepo.save(job);
  }
}
