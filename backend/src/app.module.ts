import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
import { CrmModule } from './modules/crm/crm.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { HealthController } from './health.controller';
import { User } from './modules/auth/entities/user.entity';
import { Company } from './modules/crm/entities/company.entity';
import { Contact } from './modules/crm/entities/contact.entity';
import { Project } from './modules/projects/entities/project.entity';
import { ActivityCatalogItem } from './modules/projects/entities/activity-catalog-item.entity';
import { ProjectActivityTemplate } from './modules/projects/entities/project-activity-template.entity';
import { ProjectBaseActivity } from './modules/projects/entities/project-base-activity.entity';
import { Actividad } from './modules/activities/entities/actividad.entity';
import { TimeEntry } from './modules/activities/entities/time-entry.entity';
import { ActivityEstadoDef } from './modules/activities/entities/activity-estado-def.entity';
import { SupervisorResponsable } from './modules/team/entities/supervisor-responsable.entity';
import { ActivitiesModule } from './modules/activities/activities.module';
import { TeamModule } from './modules/team/team.module';
import { UsersModule } from './modules/users/users.module';
import { CollaborationEntry } from './modules/operations/entities/collaboration-entry.entity';
import { ApprovalRequest } from './modules/operations/entities/approval-request.entity';
import { UserNotification } from './modules/operations/entities/user-notification.entity';
import { OperationsModule } from './modules/operations/operations.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DATABASE_HOST', 'localhost'),
        port: parseInt(config.get('DATABASE_PORT', '5433'), 10),
        username: config.get('DATABASE_USER', 'postgres'),
        password: config.get('DATABASE_PASSWORD', 'postgres'),
        database: config.get('DATABASE_NAME', 'erp_crm'),
        entities: [
          User,
          Company,
          Contact,
          Project,
          ActivityCatalogItem,
          ProjectActivityTemplate,
          ProjectBaseActivity,
          Actividad,
          TimeEntry,
          ActivityEstadoDef,
          SupervisorResponsable,
          CollaborationEntry,
          ApprovalRequest,
          UserNotification,
        ],
        synchronize: config.get('TYPEORM_SYNC', 'true') === 'true',
        logging: config.get('TYPEORM_LOG', 'false') === 'true',
      }),
    }),
    AuthModule,
    CrmModule,
    ProjectsModule,
    TeamModule,
    ActivitiesModule,
    UsersModule,
    OperationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
