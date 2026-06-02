import {
  Body,
  Controller,
  Get,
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
import { RequestBackupDto, RequestRestoreDto } from './dto/admin-security.dto';
import { AdminSecurityService } from './admin-security.service';

@Controller('admin-security')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.SUPERADMIN)
export class AdminSecurityController {
  constructor(private readonly adminSecurity: AdminSecurityService) {}

  @Get('summary')
  summary() {
    return this.adminSecurity.getSummary();
  }

  @Get('events')
  events(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 100;
    return this.adminSecurity.listEvents(Number.isFinite(parsed) ? parsed : 100);
  }

  @Get('backups')
  backups(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 50;
    return this.adminSecurity.listBackups(Number.isFinite(parsed) ? parsed : 50);
  }

  @Get('restores')
  restores(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 50;
    return this.adminSecurity.listRestores(Number.isFinite(parsed) ? parsed : 50);
  }

  @Post('backups')
  requestBackup(@CurrentUser() user: User, @Body() dto: RequestBackupDto) {
    return this.adminSecurity.requestBackup(user, dto);
  }

  @Post('restores')
  requestRestore(@CurrentUser() user: User, @Body() dto: RequestRestoreDto) {
    return this.adminSecurity.requestRestore(user, dto);
  }
}
