import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { CreateActivityCatalogItemDto } from './dto/create-activity-catalog-item.dto';
import { UpdateActivityCatalogItemDto } from './dto/update-activity-catalog-item.dto';
import { CreateProjectActivityTemplateDto } from './dto/create-project-activity-template.dto';
import { SetProjectBaseActivitiesDto } from './dto/set-project-base-activities.dto';
import { AssignProjectBaseActivityDto } from './dto/assign-project-base-activity.dto';
import { CreateBaseActivitySubactivityDto } from './dto/create-base-activity-subactivity.dto';

@Controller('projects')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get('summary')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  findAllSummary(@CurrentUser() user: User, @Query('companyId') companyId?: string) {
    return this.projects.findAllSummary(user, companyId);
  }

  @Get()
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  findAll(
    @CurrentUser() user: User,
    @Query('companyId') companyId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.projects.findAll(user, companyId, page, limit);
  }

  @Post()
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: User) {
    return this.projects.create(dto, user);
  }

  @Get('catalog/activities')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  listActivityCatalog() {
    return this.projects.listActivityCatalog();
  }

  @Post('catalog/activities')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  createActivityCatalogItem(
    @Body() dto: CreateActivityCatalogItemDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.createActivityCatalogItem(dto, user);
  }

  @Patch('catalog/activities/:id')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  updateActivityCatalogItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityCatalogItemDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.updateActivityCatalogItem(id, dto, user);
  }

  @Delete('catalog/activities/:id')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  removeActivityCatalogItem(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.projects.removeActivityCatalogItem(id, user);
  }

  @Get('templates/activity-sets')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  listActivityTemplates() {
    return this.projects.listActivityTemplates();
  }

  @Post('templates/activity-sets')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN, UserRole.SUPERVISOR)
  createActivityTemplate(
    @Body() dto: CreateProjectActivityTemplateDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.createActivityTemplate(dto, user);
  }

  @Get(':id/base-activities')
  listProjectBaseActivities(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.projects.listProjectBaseActivities(id, user);
  }

  @Post(':id/base-activities')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN, UserRole.SUPERVISOR)
  setProjectBaseActivities(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetProjectBaseActivitiesDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.setProjectBaseActivities(id, dto, user);
  }

  @Post(':id/base-activities/:baseActivityId/assign')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN, UserRole.SUPERVISOR)
  assignProjectBaseActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('baseActivityId', ParseUUIDPipe) baseActivityId: string,
    @Body() dto: AssignProjectBaseActivityDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.assignProjectBaseActivity(id, baseActivityId, dto, user);
  }

  @Post(':id/base-activities/:baseActivityId/subactivities')
  @Roles(
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
    UserRole.SUPERVISOR,
    UserRole.RESPONSABLE,
  )
  createBaseActivitySubactivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('baseActivityId', ParseUUIDPipe) baseActivityId: string,
    @Body() dto: CreateBaseActivitySubactivityDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.createBaseActivitySubactivity(id, baseActivityId, dto, user);
  }

  @Get(':id/base-activities/board')
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN, UserRole.SUPERVISOR)
  listBaseActivitiesBoard(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.projects.listBaseActivitiesBoard(id, user);
  }

  @Get(':id')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.projects.findOne(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: User,
  ) {
    return this.projects.update(id, dto, user);
  }
}
