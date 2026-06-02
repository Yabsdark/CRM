import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { Actividad } from '../activities/entities/actividad.entity';
import { Company } from '../crm/entities/company.entity';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { AdminSecurityModule } from '../admin-security/admin-security.module';
import { Project } from './entities/project.entity';
import { ActivityCatalogItem } from './entities/activity-catalog-item.entity';
import { ProjectActivityTemplate } from './entities/project-activity-template.entity';
import { ProjectBaseActivity } from './entities/project-base-activity.entity';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Project,
      Company,
      User,
      Actividad,
      ActivityCatalogItem,
      ProjectActivityTemplate,
      ProjectBaseActivity,
    ]),
    KnowledgeModule,
    AdminSecurityModule,
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
