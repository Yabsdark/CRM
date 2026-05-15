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
import { CreateLeaveRequestDto, ResolveLeaveDto } from './dto/leave.dto';
import { LeaveRequestsService } from './leave-requests.service';

@Controller('people/leave')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class LeaveRequestsController {
  constructor(private readonly leave: LeaveRequestsService) {}

  @Post('requests')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  create(@CurrentUser() user: User, @Body() dto: CreateLeaveRequestDto) {
    return this.leave.create(user, dto);
  }

  @Get('requests/mine')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  mine(@CurrentUser() user: User) {
    return this.leave.listMine(user);
  }

  @Get('requests/pending')
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  pending(@CurrentUser() user: User) {
    return this.leave.listPendingForApprover(user);
  }

  @Patch('requests/:id/resolve')
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  resolve(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveLeaveDto,
  ) {
    return this.leave.resolve(user, id, dto);
  }
}
