import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../crm/entities/company.entity';
import { TeamModule } from '../team/team.module';
import { Actividad } from './entities/actividad.entity';
import { TimeEntry } from './entities/time-entry.entity';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Actividad, TimeEntry, Company]),
    TeamModule,
  ],
  controllers: [ActivitiesController],
  providers: [ActivitiesService],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
