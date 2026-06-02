import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import { AnalyticsService } from './analytics.service';
import { AnalyticsSummaryQueryDto } from './dto/analytics-summary-query.dto';

@Controller('analytics')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Agregados operativos/económicos sin devolver el listado completo de actividades. */
  @Get('summary')
  @Roles(
    UserRole.RESPONSABLE,
    UserRole.SUPERVISOR,
    UserRole.DIRECCION,
    UserRole.SUPERADMIN,
  )
  summary(
    @CurrentUser() user: User,
    @Query() query: AnalyticsSummaryQueryDto,
  ) {
    return this.analytics.getSummary(user, query);
  }
}
