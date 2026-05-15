import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UserRole } from '../../common/enums/user-role.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import {
  CreateAssignmentDto,
  CreateEvaluationCycleDto,
  CreateEvaluationTemplateDto,
  PatchAssignmentBajaDto,
  PatchEvaluationCycleDto,
  SaveResponsesDto,
} from './dto/evaluation.dto';
import { EvaluationsService } from './evaluations.service';

@Controller('people/evaluations')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class EvaluationsController {
  constructor(private readonly evaluations: EvaluationsService) {}

  @Post('templates')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createTemplate(
    @CurrentUser() user: User,
    @Body() dto: CreateEvaluationTemplateDto,
  ) {
    return this.evaluations.createTemplate(user, dto);
  }

  @Post('templates/seed-default')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  /** Solo Dirección / administración global. Crea una nueva versión de la plantilla base (no muta versiones anteriores). */
  seedDefault(@CurrentUser() user: User) {
    return this.evaluations.seedDefaultTemplate(user);
  }

  @Post('templates/seed-fed')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  /** Solo Dirección / administración global. Inyecta el modelo FED (12 indicadores) como nueva versión de plantilla. */
  seedFed(@CurrentUser() user: User) {
    return this.evaluations.seedFedInstitutionalTemplate(user);
  }

  @Get('templates')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  listTemplates(@CurrentUser() user: User) {
    return this.evaluations.listTemplates(user);
  }

  @Post('cycles')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createCycle(
    @CurrentUser() user: User,
    @Body() dto: CreateEvaluationCycleDto,
  ) {
    return this.evaluations.createCycle(user, dto);
  }

  @Patch('cycles/:id')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  patchCycle(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchEvaluationCycleDto,
  ) {
    return this.evaluations.patchCycle(user, id, dto);
  }

  @Get('cycles')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  listCycles(@CurrentUser() user: User) {
    return this.evaluations.listCycles(user);
  }

  @Post('assignments')
  @Roles(
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  createAssignment(
    @CurrentUser() user: User,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.evaluations.createAssignment(user, dto);
  }

  @Get('assignments/as-evaluator')
  @Roles(
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  asEvaluator(
    @CurrentUser() user: User,
    @Query('incluirBajas') incluirBajas?: string,
  ) {
    const flag = incluirBajas === 'true' || incluirBajas === '1';
    return this.evaluations.listAssignmentsAsEvaluator(user, {
      incluirBajas: flag,
    });
  }

  @Get('assignments/as-evaluatee')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  asEvaluatee(
    @CurrentUser() user: User,
    @Query('incluirBajas') incluirBajas?: string,
  ) {
    const flag = incluirBajas === 'true' || incluirBajas === '1';
    return this.evaluations.listAssignmentsAsEvaluatee(user, {
      incluirBajas: flag,
    });
  }

  @Get('assignments/inactive')
  @Roles(UserRole.SUPERADMIN)
  listInactiveAssignments(@CurrentUser() user: User) {
    return this.evaluations.listInactiveAssignmentsSuperadmin(user);
  }

  @Get('assignments/:id')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  detail(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.evaluations.getAssignmentDetail(user, id);
  }

  @Patch('assignments/:id/responses')
  @Roles(
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  saveResponses(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveResponsesDto,
  ) {
    return this.evaluations.saveResponses(user, id, dto);
  }

  @Post('assignments/:id/submit')
  @Roles(
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  submit(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.evaluations.submit(user, id);
  }

  @Patch('assignments/:id/baja')
  @Roles(UserRole.SUPERADMIN)
  darDeBajaAsignacion(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchAssignmentBajaDto,
  ) {
    return this.evaluations.darDeBajaAsignacion(user, id, dto);
  }

  @Patch('assignments/:id/reactivar')
  @Roles(UserRole.SUPERADMIN)
  reactivarAsignacion(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.evaluations.reactivarAsignacion(user, id);
  }

  @Get('assignments/:id/summary')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  summary(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.evaluations.summary(user, id);
  }
}
