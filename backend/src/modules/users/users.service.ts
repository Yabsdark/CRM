import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly jwt: JwtService,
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

  async setTarifa(id: string, tarifa: number | null | undefined) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    if (u.rol === UserRole.SUPERADMIN) {
      throw new ForbiddenException('No se ajusta tarifa a cuenta de administración global');
    }
    u.tarifaHonorariosHora =
      tarifa === null || tarifa === undefined ? null : String(tarifa);
    return this.repo.save(u);
  }

  async setRole(id: string, rol: UserRole) {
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
    return this.repo.save(u);
  }

  async setArea(id: string, area: string | null | undefined) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    u.area =
      area === null || area === undefined || area.trim() === ''
        ? null
        : area.trim();
    return this.repo.save(u);
  }

  async setActivo(id: string, activo: boolean) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    u.activo = !!activo;
    return this.repo.save(u);
  }

  async generateAccessLink(userId: string): Promise<{ url: string }> {
    const u = await this.repo.findOne({ where: { id: userId } });
    if (!u) {
      throw new NotFoundException('Usuario no encontrado');
    }
    const token = await this.jwt.signAsync(
      { sub: u.id, kind: 'password-setup' },
      { expiresIn: '10m' },
    );
    const base =
      process.env.APP_BASE_URL ??
      process.env.FRONTEND_URL ??
      'http://localhost:5173';
    const url = `${base.replace(/\/+$/, '')}/password-setup?token=${encodeURIComponent(token)}`;
    return { url };
  }
}
