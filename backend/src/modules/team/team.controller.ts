import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UserRole } from '../../common/enums/user-role.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import { LinkDto } from './dto/link.dto';
import { TeamService } from './team.service';

@Controller('team')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get('links')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  listAll() {
    return this.team.listLinks();
  }

  @Post('link')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  link(@Body() body: LinkDto) {
    return this.team.link(body.supervisorId, body.responsableId);
  }

  @Delete('link')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  unlink(@Body() body: LinkDto) {
    return this.team.unlink(body.supervisorId, body.responsableId);
  }

  @Get('mis-responsables')
  @Roles(UserRole.SUPERVISOR)
  async myTeam(@CurrentUser() user: User) {
    const ids = await this.team.getResponsableIdsForSupervisor(user.id);
    return { ids };
  }

  @Get('mis-supervisores')
  @Roles(UserRole.RESPONSABLE)
  mySupervisors(@CurrentUser() user: User) {
    return this.team.getSupervisionCandidatesForResponsable(user.id);
  }

  /** Supervisores vinculados al responsable (mismo criterio que en actividades). */
  @Get('supervisores-de/:responsableId')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  supervisoresDe(
    @Param('responsableId', ParseUUIDPipe) responsableId: string,
    @CurrentUser() user: User,
  ) {
    return this.team.listSupervisoresForViewer(user, responsableId);
  }
}
