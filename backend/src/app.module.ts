import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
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
import { PeopleModule } from './modules/people/people.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { KnowledgeModule } from './modules/knowledge/knowledge.module';
import { AdminSecurityModule } from './modules/admin-security/admin-security.module';
import { HrIncident } from './modules/people/entities/hr-incident.entity';
import { LeaveRequest } from './modules/people/entities/leave-request.entity';
import { EvaluationTemplate } from './modules/people/entities/evaluation-template.entity';
import { EvaluationCriterion } from './modules/people/entities/evaluation-criterion.entity';
import { EvaluationCycle } from './modules/people/entities/evaluation-cycle.entity';
import { EvaluationAssignment } from './modules/people/entities/evaluation-assignment.entity';
import { EvaluationResponse } from './modules/people/entities/evaluation-response.entity';
import { KnowledgeArticle } from './modules/knowledge/entities/knowledge-article.entity';
import { ActivityChecklistTemplate } from './modules/knowledge/entities/activity-checklist-template.entity';
import { ChecklistItem } from './modules/knowledge/entities/checklist-item.entity';
import { KnowledgeAssessment } from './modules/knowledge/entities/knowledge-assessment.entity';
import { AssessmentQuestion } from './modules/knowledge/entities/assessment-question.entity';
import { AssessmentAttempt } from './modules/knowledge/entities/assessment-attempt.entity';
import { UserSkill } from './modules/knowledge/entities/user-skill.entity';
import { SecurityAuditEvent } from './modules/admin-security/entities/security-audit-event.entity';
import { BackupJob } from './modules/admin-security/entities/backup-job.entity';
import { RestoreJob } from './modules/admin-security/entities/restore-job.entity';
import { AuthSession } from './modules/auth/entities/auth-session.entity';
import { PasswordSetupToken } from './modules/auth/entities/password-setup-token.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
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
          HrIncident,
          LeaveRequest,
          EvaluationTemplate,
          EvaluationCriterion,
          EvaluationCycle,
          EvaluationAssignment,
          EvaluationResponse,
          KnowledgeArticle,
          ActivityChecklistTemplate,
          ChecklistItem,
          KnowledgeAssessment,
          AssessmentQuestion,
          AssessmentAttempt,
          UserSkill,
          AuthSession,
          PasswordSetupToken,
          SecurityAuditEvent,
          BackupJob,
          RestoreJob,
        ],
        synchronize: (() => {
          const raw = config.get<string>('TYPEORM_SYNC');
          if (raw !== undefined && raw !== '') {
            return raw === 'true';
          }
          return process.env.NODE_ENV !== 'production';
        })(),
        migrationsRun: config.get('TYPEORM_MIGRATIONS_RUN', 'false') === 'true',
        migrations: [join(process.cwd(), 'migrations', '*{.ts,.js}')],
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
    PeopleModule,
    AnalyticsModule,
    KnowledgeModule,
    AdminSecurityModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
