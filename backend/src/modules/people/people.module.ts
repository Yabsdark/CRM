import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { OperationsModule } from '../operations/operations.module';
import { TeamModule } from '../team/team.module';
import { EvaluationAssignment } from './entities/evaluation-assignment.entity';
import { EvaluationCriterion } from './entities/evaluation-criterion.entity';
import { EvaluationCycle } from './entities/evaluation-cycle.entity';
import { EvaluationResponse } from './entities/evaluation-response.entity';
import { EvaluationTemplate } from './entities/evaluation-template.entity';
import { HrIncident } from './entities/hr-incident.entity';
import { LeaveRequest } from './entities/leave-request.entity';
import { EvaluationsBootstrapService } from './evaluations-bootstrap.service';
import { EvaluationsController } from './evaluations.controller';
import { EvaluationsService } from './evaluations.service';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { LeaveRequestsController } from './leave-requests.controller';
import { LeaveRequestsService } from './leave-requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      HrIncident,
      LeaveRequest,
      EvaluationTemplate,
      EvaluationCriterion,
      EvaluationCycle,
      EvaluationAssignment,
      EvaluationResponse,
      User,
    ]),
    TeamModule,
    OperationsModule,
  ],
  controllers: [
    IncidentsController,
    LeaveRequestsController,
    EvaluationsController,
  ],
  providers: [
    IncidentsService,
    LeaveRequestsService,
    EvaluationsService,
    EvaluationsBootstrapService,
  ],
  exports: [IncidentsService, LeaveRequestsService, EvaluationsService],
})
export class PeopleModule {}
