import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { AdminSecurityController } from './admin-security.controller';
import { AdminSecurityService } from './admin-security.service';
import { BackupJob } from './entities/backup-job.entity';
import { RestoreJob } from './entities/restore-job.entity';
import { SecurityAuditEvent } from './entities/security-audit-event.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([SecurityAuditEvent, BackupJob, RestoreJob, User]),
  ],
  controllers: [AdminSecurityController],
  providers: [AdminSecurityService],
  exports: [AdminSecurityService],
})
export class AdminSecurityModule {}
