import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { PasswordSetupToken } from '../auth/entities/password-setup-token.entity';
import { User } from '../auth/entities/user.entity';
import { AdminSecurityService } from '../admin-security/admin-security.service';
import { buildPasswordSetupExpiry } from '../auth/auth-session.policy';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    @InjectRepository(PasswordSetupToken)
    private readonly passwordSetupTokens: Repository<PasswordSetupToken>,
    private readonly adminSecurity: AdminSecurityService,
  ) {}

  async listPublic(viewer: User) {
    const rows = await this.repo.find({
      select: [
        'id',
        'emailLogin',
        'nombre',
        'apellido',
        'rol',
        'activo',
        'tarifaHonorariosHora',
        'area',
      ],
      order: { nombre: 'ASC' },
    });
    const filtered =
      viewer.rol === UserRole.SUPERADMIN
        ? rows
        : rows.filter((u) => u.rol !== UserRole.SUPERADMIN);
    const canTarifa =
      viewer.rol === UserRole.DIRECCION || viewer.rol === UserRole.SUPERADMIN;
    return filtered.map((u) => ({
      id: u.id,
      emailLogin: u.emailLogin,
      nombre: u.nombre,
      apellido: u.apellido,
      rol: u.rol,
      activo: u.activo,
      area: u.area,
      ...(canTarifa
        ? { tarifaHonorariosHora: u.tarifaHonorariosHora }
        : {}),
    }));
  }

  async setTarifa(id: string, tarifa: number | null | undefined, actor: User) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    if (u.rol === UserRole.SUPERADMIN) {
      throw new ForbiddenException('No se ajusta tarifa a cuenta de administración global');
    }
    u.tarifaHonorariosHora =
      tarifa === null || tarifa === undefined ? null : String(tarifa);
    const saved = await this.repo.save(u);
    await this.adminSecurity.recordEvent({
      category: 'access-control',
      action: 'users.tarifa.updated',
      actorUserId: actor.id,
      entityType: 'User',
      entityId: saved.id,
      severity: 'warning',
    });
    return saved;
  }

  async setRole(id: string, rol: UserRole, actor: User) {
    if (rol === UserRole.SUPERADMIN) {
      throw new ForbiddenException(
        'Ese nivel de acceso no se asigna desde la aplicación.',
      );
    }
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    u.rol = rol;
    const saved = await this.repo.save(u);
    await this.adminSecurity.recordEvent({
      category: 'access-control',
      action: 'users.role.updated',
      actorUserId: actor.id,
      entityType: 'User',
      entityId: saved.id,
      severity: 'critical',
      metadata: { rol },
    });
    return saved;
  }

  async setArea(id: string, area: string | null | undefined, actor: User) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    u.area =
      area === null || area === undefined || area.trim() === ''
        ? null
        : area.trim();
    const saved = await this.repo.save(u);
    await this.adminSecurity.recordEvent({
      category: 'access-control',
      action: 'users.area.updated',
      actorUserId: actor.id,
      entityType: 'User',
      entityId: saved.id,
      severity: 'info',
    });
    return saved;
  }

  async setActivo(id: string, activo: boolean, actor: User) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    u.activo = !!activo;
    const saved = await this.repo.save(u);
    await this.adminSecurity.recordEvent({
      category: 'access-control',
      action: 'users.state.updated',
      actorUserId: actor.id,
      entityType: 'User',
      entityId: saved.id,
      severity: 'warning',
      metadata: { activo: saved.activo },
    });
    return saved;
  }

  async generateAccessLink(userId: string, actor: User): Promise<{ url: string }> {
    const u = await this.repo.findOne({ where: { id: userId } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    await this.passwordSetupTokens
      .createQueryBuilder()
      .update(PasswordSetupToken)
      .set({ usedAt: new Date() })
      .where('user_id = :userId', { userId: u.id })
      .andWhere('used_at IS NULL')
      .execute();

    const token = randomBytes(48).toString('hex');
    await this.passwordSetupTokens.save(
      this.passwordSetupTokens.create({
        userId: u.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: buildPasswordSetupExpiry(),
        usedAt: null,
        createdByUserId: actor.id,
      }),
    );
    const base =
      process.env.APP_BASE_URL ??
      process.env.FRONTEND_URL ??
      'http://localhost:5173';
    const url = `${base.replace(/\/+$/, '')}/password-setup?token=${encodeURIComponent(token)}`;
    await this.adminSecurity.recordEvent({
      category: 'access-control',
      action: 'users.access_link.generated',
      actorUserId: actor.id,
      entityType: 'User',
      entityId: u.id,
      severity: 'warning',
    });
    return { url };
  }
}
