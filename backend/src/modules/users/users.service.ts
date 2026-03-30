import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async listPublic(viewer: User) {
    const rows = await this.repo.find({
      select: ['id', 'emailLogin', 'nombre', 'apellido', 'rol', 'activo'],
      order: { nombre: 'ASC' },
    });
    if (viewer.rol === UserRole.SUPERADMIN) {
      return rows;
    }
    // Quien no es administración global no debe ver ni revisar esa cuenta en el listado.
    return rows.filter((u) => u.rol !== UserRole.SUPERADMIN);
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
}
