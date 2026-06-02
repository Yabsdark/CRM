import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordSetupToken } from '../auth/entities/password-setup-token.entity';
import { User } from '../auth/entities/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AdminSecurityModule } from '../admin-security/admin-security.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, PasswordSetupToken]),
    AdminSecurityModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
