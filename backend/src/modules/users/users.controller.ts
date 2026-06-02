import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { PatchAreaDto } from './dto/patch-area.dto';
import { PatchActivoDto } from './dto/patch-activo.dto';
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
    @CurrentUser() user: User,
  ) {
    return this.users.setTarifa(id, dto.tarifaHonorariosHora, user);
  }

  @Patch(':id/role')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  patchRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchRoleDto,
    @CurrentUser() user: User,
  ) {
    return this.users.setRole(id, dto.rol, user);
  }

  @Patch(':id/area')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  patchArea(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchAreaDto,
    @CurrentUser() user: User,
  ) {
    return this.users.setArea(id, dto.area, user);
  }

  @Patch(':id/estado')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  patchEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatchActivoDto,
    @CurrentUser() user: User,
  ) {
    return this.users.setActivo(id, dto.activo, user);
  }

  @Post(':id/access-link')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  getAccessLink(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.users.generateAccessLink(id, user);
  }
}
