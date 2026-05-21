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
@UseGuards(AuthGuard('jwt'))
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get('bundles')
  listBundles(@Query('idCatalogoActividad') idCatalogoActividad?: string) {
    return this.knowledge.listBundles(idCatalogoActividad);
  }

  @Get('activities/:activityId/context')
  getActivityContext(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.getActivityKnowledgeContext(activityId, user);
  }

  @Get('skills')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  listSkills(@Query('userId') userId?: string) {
    return this.knowledge.listSkills(userId);
  }

  @Get('warnings')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  warnings(
    @Query('idCatalogoActividad') idCatalogoActividad: string,
    @Query('idUsuario') idUsuario: string,
  ) {
    return this.knowledge.buildSkillWarnings(idCatalogoActividad, idUsuario);
  }

  @Post('articles')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createArticle(
    @Body() dto: CreateKnowledgeArticleDto,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.createArticle(dto, user);
  }

  @Post('checklists')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createChecklist(@Body() dto: CreateChecklistTemplateDto) {
    return this.knowledge.createChecklist(dto);
  }

  @Post('assessments')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createAssessment(@Body() dto: CreateAssessmentDto) {
    return this.knowledge.createAssessment(dto);
  }

  @Post('assessments/:id/attempts')
  submitAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssessmentAttemptDto,
    @CurrentUser() user: User,
  ) {
    return this.knowledge.submitAttempt(id, user, dto);
  }
}
