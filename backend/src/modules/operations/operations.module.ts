import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivitiesModule } from '../activities/activities.module';
import { Actividad } from '../activities/entities/actividad.entity';
import { User } from '../auth/entities/user.entity';
import { Project } from '../projects/entities/project.entity';
import { ApprovalRequest } from './entities/approval-request.entity';
import { CollaborationEntry } from './entities/collaboration-entry.entity';
import { UserNotification } from './entities/user-notification.entity';
import { ApprovalService } from './approval.service';
import { ApprovalsController } from './approvals.controller';
import { CollaborationService } from './collaboration.service';
import { CollaborationController } from './collaboration.controller';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CollaborationEntry,
      ApprovalRequest,
      UserNotification,
      Actividad,
      Project,
      User,
    ]),
    forwardRef(() => ActivitiesModule),
  ],
  controllers: [
    CollaborationController,
    ApprovalsController,
    NotificationsController,
  ],
  providers: [CollaborationService, ApprovalService, NotificationsService],
  exports: [CollaborationService, ApprovalService, NotificationsService],
})
export class OperationsModule {}
