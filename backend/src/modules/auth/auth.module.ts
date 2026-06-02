import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolveJwtSecret } from '../../common/config/jwt-config';
import { AdminSecurityModule } from '../admin-security/admin-security.module';
import { AuthSession } from './entities/auth-session.entity';
import { PasswordSetupToken } from './entities/password-setup-token.entity';
import { User } from './entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistrationGuard } from './guards/registration.guard';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, AuthSession, PasswordSetupToken]),
    AdminSecurityModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: resolveJwtSecret(config),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, RegistrationGuard],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
