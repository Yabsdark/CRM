import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';

/**
 * Permite POST /auth/register solo si ALLOW_PUBLIC_REGISTER=true
 * o si aún no hay usuarios (bootstrap del primer SUPERADMIN).
 */
@Injectable()
export class RegistrationGuard implements CanActivate {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  async canActivate(_context: ExecutionContext): Promise<boolean> {
    const allowPublic =
      this.config.get<string>('ALLOW_PUBLIC_REGISTER', 'false') === 'true';
    if (allowPublic) {
      return true;
    }
    const count = await this.users.count();
    if (count === 0) {
      return true;
    }
    throw new ForbiddenException(
      'El registro público está deshabilitado. Solicita una cuenta al administrador.',
    );
  }
}
