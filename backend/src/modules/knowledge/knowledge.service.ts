import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { Actividad } from '../activities/entities/actividad.entity';
import { ActivityCatalogItem } from '../projects/entities/activity-catalog-item.entity';
import { ProjectBaseActivity } from '../projects/entities/project-base-activity.entity';
import {
  AssessmentQuestionInputDto,
  CreateAssessmentDto,
  CreateChecklistTemplateDto,
  CreateKnowledgeArticleDto,
  SubmitAssessmentAttemptDto,
} from './dto/knowledge.dto';
import { ActivityChecklistTemplate } from './entities/activity-checklist-template.entity';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { ChecklistItem } from './entities/checklist-item.entity';
import { KnowledgeArticle } from './entities/knowledge-article.entity';
import { KnowledgeAssessment } from './entities/knowledge-assessment.entity';
import { UserSkill } from './entities/user-skill.entity';
import {
  calculateKnowledgeScore,
  resolveKnowledgeLevel,
} from './knowledge-scoring';

@Injectable()
export class KnowledgeService {
  constructor(
    @InjectRepository(KnowledgeArticle)
    private readonly articles: Repository<KnowledgeArticle>,
    @InjectRepository(ActivityChecklistTemplate)
    private readonly checklists: Repository<ActivityChecklistTemplate>,
    @InjectRepository(ChecklistItem)
    private readonly checklistItems: Repository<ChecklistItem>,
    @InjectRepository(KnowledgeAssessment)
    private readonly assessments: Repository<KnowledgeAssessment>,
    @InjectRepository(AssessmentQuestion)
    private readonly questions: Repository<AssessmentQuestion>,
    @InjectRepository(AssessmentAttempt)
    private readonly attempts: Repository<AssessmentAttempt>,
    @InjectRepository(UserSkill)
    private readonly skills: Repository<UserSkill>,
    @InjectRepository(Actividad)
    private readonly activities: Repository<Actividad>,
    @InjectRepository(ProjectBaseActivity)
    private readonly projectBaseActivities: Repository<ProjectBaseActivity>,
    @InjectRepository(ActivityCatalogItem)
    private readonly catalog: Repository<ActivityCatalogItem>,
  ) {}

  async listBundles(idCatalogoActividad?: string) {
    const where = idCatalogoActividad
      ? { idCatalogoActividad, activo: true }
      : { activo: true };
    const [articles, checklists, assessments] = await Promise.all([
      this.articles.find({
        where,
        relations: ['catalogoActividad'],
        order: { updatedAt: 'DESC' },
      }),
      this.checklists.find({
        where,
        relations: ['catalogoActividad', 'items'],
        order: { updatedAt: 'DESC' },
      }),
      this.assessments.find({
        where,
        relations: ['catalogoActividad', 'preguntas'],
        order: { updatedAt: 'DESC' },
      }),
    ]);
    return { articles, checklists, assessments };
  }

  async createArticle(dto: CreateKnowledgeArticleDto, user: User) {
    await this.assertCatalogItem(dto.idCatalogoActividad);
    const row = this.articles.create({
      idCatalogoActividad: dto.idCatalogoActividad ?? null,
      titulo: dto.titulo.trim(),
      categoria: dto.categoria?.trim() || null,
      contenido: dto.contenido.trim(),
      version: dto.version ?? 1,
      activo: true,
      idCreadoPor: user.id,
    });
    return this.articles.save(row);
  }

  async createChecklist(dto: CreateChecklistTemplateDto) {
    await this.assertCatalogItem(dto.idCatalogoActividad);
    const checklist = await this.checklists.save(
      this.checklists.create({
        idCatalogoActividad: dto.idCatalogoActividad ?? null,
        titulo: dto.titulo.trim(),
        descripcion: dto.descripcion?.trim() || null,
        activo: true,
      }),
    );
    if (dto.items?.length) {
      await this.checklistItems.save(
        dto.items.map((item, idx) =>
          this.checklistItems.create({
            idTemplate: checklist.id,
            texto: item.texto.trim(),
            evidenciaRequerida: item.evidenciaRequerida?.trim() || null,
            obligatorio: item.obligatorio ?? true,
            orden: item.orden ?? idx,
          }),
        ),
      );
    }
    return this.checklists.findOne({
      where: { id: checklist.id },
      relations: ['items', 'catalogoActividad'],
    });
  }

  async createAssessment(dto: CreateAssessmentDto) {
    await this.assertCatalogItem(dto.idCatalogoActividad);
    const assessment = await this.assessments.save(
      this.assessments.create({
        idCatalogoActividad: dto.idCatalogoActividad ?? null,
        titulo: dto.titulo.trim(),
        descripcion: dto.descripcion?.trim() || null,
        puntajeMinimo: dto.puntajeMinimo ?? 80,
        activo: true,
      }),
    );
    if (dto.preguntas?.length) {
      await this.questions.save(
        dto.preguntas.map((q, idx) =>
          this.questionFromDto(assessment.id, q, idx),
        ),
      );
    }
    return this.assessments.findOne({
      where: { id: assessment.id },
      relations: ['preguntas', 'catalogoActividad'],
    });
  }

  async submitAttempt(idAssessment: string, user: User, dto: SubmitAssessmentAttemptDto) {
    const assessment = await this.assessments.findOne({
      where: { id: idAssessment, activo: true },
      relations: ['preguntas'],
    });
    if (!assessment) {
      throw new NotFoundException('Evaluación de conocimiento no encontrada');
    }
    const puntaje = calculateKnowledgeScore(assessment.preguntas ?? [], dto.respuestas);
    const aprobado = puntaje >= assessment.puntajeMinimo;
    const attempt = await this.attempts.save(
      this.attempts.create({
        idAssessment,
        idUsuario: user.id,
        respuestas: dto.respuestas,
        puntaje: puntaje.toFixed(2),
        aprobado,
      }),
    );
    if (assessment.idCatalogoActividad) {
      await this.upsertSkill(
        user.id,
        assessment.idCatalogoActividad,
        idAssessment,
        puntaje,
        aprobado,
      );
    }
    return attempt;
  }

  async listSkills(userId?: string) {
    return this.skills.find({
      where: userId ? { idUsuario: userId } : {},
      relations: ['usuario', 'catalogoActividad', 'assessment'],
      order: { updatedAt: 'DESC' },
    });
  }

  async getActivityKnowledgeContext(activityId: string, user?: User) {
    const activity = await this.activities.findOne({ where: { id: activityId } });
    if (!activity) {
      throw new NotFoundException('Actividad no encontrada');
    }
    const catalogId = await this.resolveCatalogIdForActivity(activity);
    if (!catalogId) {
      return {
        idCatalogoActividad: null,
        articles: [],
        checklists: [],
        assessments: [],
        warnings: [],
      };
    }
    const bundle = await this.listBundles(catalogId);
    const warnings =
      user && activity.idResponsable
        ? await this.buildSkillWarnings(catalogId, activity.idResponsable)
        : [];
    return { idCatalogoActividad: catalogId, ...bundle, warnings };
  }

  async buildSkillWarnings(idCatalogoActividad: string, idUsuario: string) {
    const skill = await this.skills.findOne({
      where: { idCatalogoActividad, idUsuario },
      relations: ['catalogoActividad'],
    });
    if (skill?.aprobado) {
      return [];
    }
    const catalogItem =
      skill?.catalogoActividad ??
      (await this.catalog.findOne({ where: { id: idCatalogoActividad } }));
    return [
      {
        type: 'MISSING_KNOWLEDGE_APPROVAL',
        severity: 'warning',
        message: `Responsable sin evaluación aprobada para ${catalogItem?.nombre ?? 'esta actividad base'}.`,
        idCatalogoActividad,
        idUsuario,
      },
    ];
  }

  private questionFromDto(
    idAssessment: string,
    q: AssessmentQuestionInputDto,
    idx: number,
  ) {
    return this.questions.create({
      idAssessment,
      pregunta: q.pregunta.trim(),
      tipo: (q.tipo ?? 'MULTIPLE_CHOICE').toUpperCase(),
      opciones: q.opciones ?? null,
      respuestaCorrecta: q.respuestaCorrecta?.trim() || null,
      puntos: q.puntos ?? 1,
      orden: q.orden ?? idx,
    });
  }

  private async upsertSkill(
    idUsuario: string,
    idCatalogoActividad: string,
    idAssessment: string,
    puntaje: number,
    aprobado: boolean,
  ) {
    const existing = await this.skills.findOne({
      where: { idUsuario, idCatalogoActividad },
    });
    const row =
      existing ??
      this.skills.create({
        idUsuario,
        idCatalogoActividad,
      });
    row.idAssessment = idAssessment;
    row.puntajeUltimo = puntaje.toFixed(2);
    row.aprobado = aprobado || row.aprobado;
    row.nivel = resolveKnowledgeLevel(puntaje);
    row.fechaUltimaEvaluacion = new Date();
    return this.skills.save(row);
  }

  private async assertCatalogItem(idCatalogoActividad?: string | null) {
    if (!idCatalogoActividad) return;
    const item = await this.catalog.findOne({ where: { id: idCatalogoActividad } });
    if (!item) {
      throw new BadRequestException('Actividad base de catálogo no encontrada');
    }
  }

  private async resolveCatalogIdForActivity(activity: Actividad) {
    if (!activity.idActividadBaseProyecto) return null;
    const base = await this.projectBaseActivities.findOne({
      where: { id: activity.idActividadBaseProyecto },
    });
    return base?.idCatalogoActividad ?? null;
  }
}
