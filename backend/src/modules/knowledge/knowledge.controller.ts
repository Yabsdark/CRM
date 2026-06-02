import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import {
  CreateAssessmentDto,
  CreateChecklistTemplateDto,
  CreateKnowledgeArticleDto,
  SubmitAssessmentAttemptDto,
} from './dto/knowledge.dto';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get('bundles')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  listBundles(@Query('idCatalogoActividad') idCatalogoActividad?: string) {
    return this.knowledge.listBundles(idCatalogoActividad);
  }

  @Get('activities/:activityId/context')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  getActivityContext(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.getActivityKnowledgeContext(activityId, user);
  }

  @Get('skills')
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  listSkills(@Query('userId') userId?: string) {
    return this.knowledge.listSkills(userId);
  }

  @Get('warnings')
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  warnings(
    @Query('idCatalogoActividad') idCatalogoActividad: string,
    @Query('idUsuario') idUsuario: string,
  ) {
    return this.knowledge.buildSkillWarnings(idCatalogoActividad, idUsuario);
  }

  @Post('articles')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createArticle(
    @Body() dto: CreateKnowledgeArticleDto,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.createArticle(dto, user);
  }

  @Post('checklists')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createChecklist(@Body() dto: CreateChecklistTemplateDto) {
    return this.knowledge.createChecklist(dto);
  }

  @Post('assessments')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createAssessment(@Body() dto: CreateAssessmentDto) {
    return this.knowledge.createAssessment(dto);
  }

  @Post('assessments/:id/attempts')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  submitAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssessmentAttemptDto,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.submitAttempt(id, user, dto);
  }
}
