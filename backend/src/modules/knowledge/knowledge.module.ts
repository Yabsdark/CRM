import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Actividad } from '../activities/entities/actividad.entity';
import { User } from '../auth/entities/user.entity';
import { ActivityCatalogItem } from '../projects/entities/activity-catalog-item.entity';
import { ProjectBaseActivity } from '../projects/entities/project-base-activity.entity';
import { ActivityChecklistTemplate } from './entities/activity-checklist-template.entity';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { ChecklistItem } from './entities/checklist-item.entity';
import { KnowledgeArticle } from './entities/knowledge-article.entity';
import { KnowledgeAssessment } from './entities/knowledge-assessment.entity';
import { UserSkill } from './entities/user-skill.entity';
import { KnowledgeController } from './knowledge.controller';
import { KnowledgeService } from './knowledge.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      KnowledgeArticle,
      ActivityChecklistTemplate,
      ChecklistItem,
      KnowledgeAssessment,
      AssessmentQuestion,
      AssessmentAttempt,
      UserSkill,
      Actividad,
      ProjectBaseActivity,
      ActivityCatalogItem,
      User,
    ]),
  ],
  controllers: [KnowledgeController],
  providers: [KnowledgeService],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
