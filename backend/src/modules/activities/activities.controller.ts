import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { ActivitiesService } from './activities.service';
import { ActivityEstadoCatalogService } from './activity-estado-catalog.service';
import { CreateActividadDto } from './dto/create-actividad.dto';
import { CreateActivityEstadoDefDto } from './dto/create-activity-estado-def.dto';
import { CreateManualTimeDto } from './dto/create-manual-time.dto';
import { ActivitiesQueryDto } from './dto/activities-query.dto';
import { UpdateActividadDto } from './dto/update-actividad.dto';
import { UpdateActivityEstadoDefDto } from './dto/update-activity-estado-def.dto';

@Controller('activities')
@UseGuards(AuthGuard('jwt'))
export class ActivitiesController {
  constructor(
    private readonly activities: ActivitiesService,
    private readonly estadoCatalog: ActivityEstadoCatalogService,
  ) {}

  @Get()
  findAll(
    @CurrentUser() user: User,
    @Query('incluirBajas') incluirBajas?: string,
  ) {
    return this.activities.findAll(user, incluirBajas !== '1');
  }

  /** Listado paginado con filtros y orden (misma lógica que WebSocket `query`). */
  @Post('query')
  @HttpCode(200)
  activitiesQuery(@CurrentUser() user: User, @Body() dto: ActivitiesQueryDto) {
    return this.activities.findQuery(user, dto);
  }

  @Get('estados-catalogo')
  listEstadosCatalogo() {
    return this.estadoCatalog.findAll();
  }

  @Post('estados-catalogo')
  @UseGuards(RolesGuard)
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  createEstadoCatalogo(@Body() dto: CreateActivityEstadoDefDto) {
    return this.estadoCatalog.create(dto);
  }

  @Patch('estados-catalogo/:codigo')
  @UseGuards(RolesGuard)
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  updateEstadoCatalogo(
    @Param('codigo') codigo: string,
    @Body() dto: UpdateActivityEstadoDefDto,
  ) {
    return this.estadoCatalog.update(decodeURIComponent(codigo), dto);
  }

  @Delete('estados-catalogo/:codigo')
  @UseGuards(RolesGuard)
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  removeEstadoCatalogo(@Param('codigo') codigo: string) {
    return this.estadoCatalog.remove(decodeURIComponent(codigo));
  }

  @Get('stats/mios')
  statsResponsable(@CurrentUser() user: User) {
    return this.activities.statsResponsable(user);
  }

  @Get('stats/equipo')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SUPERVISOR)
  statsSupervisor(@CurrentUser() user: User) {
    return this.activities.statsSupervisor(user);
  }

  @Get('stats/direccion')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DIRECCION, UserRole.SUPERADMIN)
  statsDireccion(@CurrentUser() user: User) {
    return this.activities.statsDireccion(user);
  }

  @Get('empresa/:companyId/otras')
  listOthersInCompany(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentUser() user: User,
  ) {
    return this.activities.listOthersInCompany(companyId, user);
  }

  @Get(':id/timer')
  listTimers(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.activities.listTimers(id, user);
  }

  @Get(':id/tiempos')
  listTimeEntries(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.activities.listTimeEntries(id, user);
  }

  @Post(':id/tiempo-manual')
  addManualTime(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateManualTimeDto,
    @CurrentUser() user: User,
  ) {
    return this.activities.addManualTime(id, dto, user);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.activities.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateActividadDto, @CurrentUser() user: User) {
    return this.activities.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActividadDto,
    @CurrentUser() user: User,
  ) {
    return this.activities.update(id, dto, user);
  }

  @Post(':id/clonar')
  clone(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.activities.cloneToMe(id, user);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Query('hard') hard?: string,
  ) {
    return this.activities.remove(id, user, hard === '1');
  }

  @Post(':id/timer/start')
  startTimer(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.activities.startTimer(id, user);
  }

  @Post(':id/timer/stop')
  stopTimer(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.activities.stopTimer(id, user);
  }
}
