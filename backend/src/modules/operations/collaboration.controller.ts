import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';
import { CollaborationService } from './collaboration.service';
import { CreateCollaborationDto } from './dto/create-collaboration.dto';

@Controller('collaboration')
@UseGuards(AuthGuard('jwt'))
export class CollaborationController {
  constructor(private readonly collaboration: CollaborationService) {}

  @Get('actividad/:activityId')
  listActivity(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @CurrentUser() user: User,
  ) {
    return this.collaboration.listByActivity(user, activityId);
  }

  @Post('actividad/:activityId')
  createOnActivity(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: CreateCollaborationDto,
    @CurrentUser() user: User,
  ) {
    return this.collaboration.createOnActivity(user, activityId, dto);
  }

  @Get('proyecto/:projectId')
  listProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: User,
  ) {
    return this.collaboration.listByProject(user, projectId);
  }

  @Post('proyecto/:projectId')
  createOnProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateCollaborationDto,
    @CurrentUser() user: User,
  ) {
    return this.collaboration.createOnProject(user, projectId, dto);
  }
}
