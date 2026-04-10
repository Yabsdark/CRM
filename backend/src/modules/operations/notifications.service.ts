import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { UserNotification } from './entities/user-notification.entity';

type NotificationInput = {
  categoria: string;
  titulo: string;
  cuerpo: string;
  severidad?: 'info' | 'warn' | 'critical';
  idActividad?: string | null;
  idProyecto?: string | null;
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(UserNotification)
    private readonly repo: Repository<UserNotification>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async notifyUsers(userIds: string[], input: NotificationInput) {
    const uniq = [...new Set(userIds.filter(Boolean))];
    if (!uniq.length) return;
    const rows = uniq.map((idUsuario) =>
      this.repo.create({
        idUsuario,
        severidad: input.severidad ?? 'info',
        categoria: input.categoria,
        titulo: input.titulo,
        cuerpo: input.cuerpo,
        idActividad: input.idActividad ?? null,
        idProyecto: input.idProyecto ?? null,
        readAt: null,
      }),
    );
    await this.repo.save(rows);
  }

  async notifyRoles(
    roles: Array<User['rol']>,
    input: NotificationInput,
    exceptUserId?: string,
  ) {
    const users = await this.users.find({
      where: { rol: In(roles), activo: true },
      select: ['id'],
    });
    const ids = users
      .map((u) => u.id)
      .filter((id) => !exceptUserId || id !== exceptUserId);
    await this.notifyUsers(ids, input);
  }

  async listMine(user: User) {
    const rows = await this.repo.find({
      where: { idUsuario: user.id },
      order: { createdAt: 'DESC' },
      take: 120,
    });
    return rows.map((r) => ({
      id: r.id,
      titulo: r.titulo,
      cuerpo: r.cuerpo,
      severidad: r.severidad,
      categoria: r.categoria,
      idActividad: r.idActividad,
      idProyecto: r.idProyecto,
      createdAt: r.createdAt.toISOString(),
      readAt: r.readAt ? r.readAt.toISOString() : null,
    }));
  }

  async markRead(user: User, id: string) {
    await this.repo.update({ id, idUsuario: user.id }, { readAt: new Date() });
    return { ok: true };
  }

  async markAllRead(user: User) {
    await this.repo
      .createQueryBuilder()
      .update(UserNotification)
      .set({ readAt: () => 'NOW()' })
      .where('id_usuario = :uid', { uid: user.id })
      .andWhere('read_at IS NULL')
      .execute();
    return { ok: true };
  }
}
