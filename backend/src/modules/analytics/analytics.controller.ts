import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';
import { AnalyticsService } from './analytics.service';
import { AnalyticsSummaryQueryDto } from './dto/analytics-summary-query.dto';

@Controller('analytics')
@UseGuards(AuthGuard('jwt'))
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Agregados operativos/económicos sin devolver el listado completo de actividades. */
  @Get('summary')
  summary(
    @CurrentUser() user: User,
    @Query() query: AnalyticsSummaryQueryDto,
  ) {
    return this.analytics.getSummary(user, query);
  }
}
