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
import { ApprovalService } from './approval.service';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { ResolveApprovalDto } from './dto/resolve-approval.dto';

@Controller('approvals')
@UseGuards(AuthGuard('jwt'))
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalService) {}

  @Post()
  create(@Body() dto: CreateApprovalDto, @CurrentUser() user: User) {
    return this.approvals.create(user, dto);
  }

  @Get('pending')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  listPending(@CurrentUser() user: User) {
    return this.approvals.listPending(user);
  }

  @Get('mine')
  listMine(@CurrentUser() user: User) {
    return this.approvals.listMine(user);
  }

  @Patch(':id/resolver')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SUPERVISOR, UserRole.DIRECCION, UserRole.SUPERADMIN)
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveApprovalDto,
    @CurrentUser() user: User,
  ) {
    return this.approvals.resolve(user, id, dto);
  }
}
