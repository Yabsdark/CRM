import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from './entities/company.entity';
import { Contact } from './entities/contact.entity';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { ContactsController } from './contacts.controller';
import { ContactsService } from './contacts.service';

@Module({
  imports: [TypeOrmModule.forFeature([Company, Contact])],
  controllers: [CompaniesController, ContactsController],
  providers: [CompaniesService, ContactsService],
  exports: [CompaniesService],
})
export class CrmModule {}
