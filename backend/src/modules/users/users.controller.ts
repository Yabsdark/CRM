import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UserRole } from '../../common/enums/user-role.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import { PatchRoleDto } from './dto/patch-role.dto';
import { PatchTarifaDto } from './dto/patch-tarifa.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION, UserRole.SUPERVISOR)
  list(@CurrentUser() viewer: User) {
    return this.users.listPublic(viewer);
  }

  @Patch(':id/tarifa')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  patchTarifa(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchTarifaDto,
  ) {
    return this.users.setTarifa(id, dto.tarifaHonorariosHora);
  }

  @Patch(':id/role')
  @Roles(UserRole.SUPERADMIN)
  patchRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchRoleDto,
  ) {
    return this.users.setRole(id, dto.rol);
  }
}
