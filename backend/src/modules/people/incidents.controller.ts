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
import { CreateIncidentDto, UpdateIncidentDto } from './dto/incident.dto';
import { IncidentsService } from './incidents.service';

@Controller('people/incidents')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  @Post()
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  create(@CurrentUser() user: User, @Body() dto: CreateIncidentDto) {
    return this.incidents.create(user, dto);
  }

  @Get()
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  list(
    @CurrentUser() user: User,
    @Query('estado') estado?: string,
    @Query('tipo') tipo?: string,
  ) {
    return this.incidents.list(user, { estado, tipo });
  }

  @Get(':id')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  getOne(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.incidents.getOne(user, id);
  }

  @Patch(':id')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncidentDto,
  ) {
    return this.incidents.update(user, id, dto);
  }
}
