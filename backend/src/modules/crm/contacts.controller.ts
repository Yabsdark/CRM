import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UserRole } from '../../common/enums/user-role.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { User } from '../auth/entities/user.entity';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Controller('companies/:companyId/contacts')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  @Roles(
    UserRole.SUPERADMIN,
    UserRole.DIRECCION,
    UserRole.SUPERVISOR,
    UserRole.RESPONSABLE,
  )
  list(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.contacts.listByCompany(companyId);
  }

  @Post()
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateContactDto,
  ) {
    return this.contacts.create(companyId, dto);
  }

  @Patch(':contactId')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  update(
    @Param('contactId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.contacts.update(id, dto);
  }

  @Delete(':contactId')
  @Roles(UserRole.SUPERADMIN, UserRole.DIRECCION)
  remove(
    @Param('contactId', ParseUUIDPipe) id: string,
    @Query('hard') hard: string | undefined,
    @CurrentUser() user: User,
  ) {
    const isHard = hard === '1' && user.rol === UserRole.SUPERADMIN;
    return this.contacts.remove(id, isHard);
  }
}
