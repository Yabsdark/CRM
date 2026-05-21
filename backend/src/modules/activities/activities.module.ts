import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { User } from '../auth/entities/user.entity';
import { Company } from '../crm/entities/company.entity';
import { Project } from '../projects/entities/project.entity';
import { TeamModule } from '../team/team.module';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { Actividad } from './entities/actividad.entity';
import { ActivityEstadoDef } from './entities/activity-estado-def.entity';
import { TimeEntry } from './entities/time-entry.entity';
import { ApprovalRequest } from '../operations/entities/approval-request.entity';
import { UserNotification } from '../operations/entities/user-notification.entity';
import { ActivitiesController } from './activities.controller';
import { ActivitiesGateway } from './activities.gateway';
import { ActivitiesService } from './activities.service';
import { ActivityEstadoCatalogService } from './activity-estado-catalog.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Actividad,
      TimeEntry,
      ActivityEstadoDef,
      Company,
      Project,
      User,
      ApprovalRequest,
      UserNotification,
    ]),
    TeamModule,
    AuthModule,
    KnowledgeModule,
  ],
  controllers: [ActivitiesController],
  providers: [ActivitiesService, ActivityEstadoCatalogService, ActivitiesGateway],
  exports: [ActivitiesService, ActivityEstadoCatalogService],
})
export class ActivitiesModule {}
