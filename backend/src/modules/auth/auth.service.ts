import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from './entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordSetupDto } from './dto/password-setup.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.users.findOne({
      where: { emailLogin: dto.email.toLowerCase() },
    });
    if (exists) {
      throw new ConflictException('El correo ya está registrado');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const total = await this.users.count();
    // Primer usuario = administración global; el resto son cuentas operativas.
    const rol = total === 0 ? UserRole.SUPERADMIN : UserRole.RESPONSABLE;
    const user = this.users.create({
      emailLogin: dto.email.toLowerCase(),
      passwordHash,
      nombre: dto.nombre,
      apellido: dto.apellido,
      rol,
    });
    await this.users.save(user);
    return this.buildTokenResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOne({
      where: { emailLogin: dto.email.toLowerCase() },
    });
    if (!user || !user.activo) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return this.buildTokenResponse(user);
  }

  async setPasswordFromToken(dto: PasswordSetupDto) {
    let payload: { sub: string; kind?: string };
    try {
      payload = await this.jwt.verifyAsync(dto.token);
    } catch {
      throw new UnauthorizedException('Enlace inválido o expirado');
    }
    if (payload.kind !== 'password-setup') {
      throw new UnauthorizedException('Enlace inválido');
    }
    const user = await this.users.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    user.passwordHash = await bcrypt.hash(dto.password, 10);
    user.activo = true;
    await this.users.save(user);
    return { ok: true };
  }

  async validateUser(userId: string): Promise<User | null> {
    return this.users.findOne({ where: { id: userId, activo: true } });
  }

  private buildTokenResponse(user: User) {
    const payload = { sub: user.id, email: user.emailLogin, rol: user.rol };
    return {
      access_token: this.jwt.sign(payload),
      user: {
        id: user.id,
        email: user.emailLogin,
        nombre: user.nombre,
        apellido: user.apellido,
        rol: user.rol,
      },
    };
  }
}
