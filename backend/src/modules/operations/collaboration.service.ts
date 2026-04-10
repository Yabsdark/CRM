import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { ActivitiesService } from '../activities/activities.service';
import { Project } from '../projects/entities/project.entity';
import { CollaborationEntry } from './entities/collaboration-entry.entity';
import { CreateCollaborationDto } from './dto/create-collaboration.dto';

@Injectable()
export class CollaborationService {
  constructor(
    @InjectRepository(CollaborationEntry)
    private readonly entries: Repository<CollaborationEntry>,
    @InjectRepository(Project)
    private readonly proyectos: Repository<Project>,
    @Inject(forwardRef(() => ActivitiesService))
    private readonly activities: ActivitiesService,
  ) {}

  private assertTipoPermitido(user: User, tipo: string) {
    if (
      tipo === 'INTERNAL_NOTE' &&
      user.rol !== UserRole.SUPERVISOR &&
      user.rol !== UserRole.DIRECCION &&
      user.rol !== UserRole.SUPERADMIN
    ) {
      throw new ForbiddenException(
        'Las notas internas solo pueden crearlas supervisión o dirección.',
      );
    }
  }

  async listByActivity(user: User, activityId: string) {
    await this.activities.findOne(activityId, user);
    const rows = await this.entries.find({
      where: { idActividad: activityId },
      relations: ['autor'],
      order: { createdAt: 'ASC' },
    });
    return rows.map((r) => this.serialize(r));
  }

  async createOnActivity(
    user: User,
    activityId: string,
    dto: CreateCollaborationDto,
  ) {
    this.assertTipoPermitido(user, dto.tipo);
    await this.activities.findOne(activityId, user);
    const row = this.entries.create({
      idActividad: activityId,
      idProyecto: null,
      idAutor: user.id,
      tipo: dto.tipo,
      cuerpo: dto.cuerpo.trim(),
      adjuntosJson: dto.adjuntos?.length ? dto.adjuntos : null,
    });
    const saved = await this.entries.save(row);
    const full = await this.entries.findOne({
      where: { id: saved.id },
      relations: ['autor'],
    });
    return this.serialize(full!);
  }

  async listByProject(_user: User, projectId: string) {
    const p = await this.proyectos.findOne({ where: { id: projectId } });
    if (!p) throw new NotFoundException('Proyecto no encontrado');
    const rows = await this.entries.find({
      where: { idProyecto: projectId },
      relations: ['autor'],
      order: { createdAt: 'ASC' },
    });
    return rows.map((r) => this.serialize(r));
  }

  async createOnProject(user: User, projectId: string, dto: CreateCollaborationDto) {
    this.assertTipoPermitido(user, dto.tipo);
    const p = await this.proyectos.findOne({ where: { id: projectId } });
    if (!p) throw new NotFoundException('Proyecto no encontrado');
    const row = this.entries.create({
      idActividad: null,
      idProyecto: projectId,
      idAutor: user.id,
      tipo: dto.tipo,
      cuerpo: dto.cuerpo.trim(),
      adjuntosJson: dto.adjuntos?.length ? dto.adjuntos : null,
    });
    const saved = await this.entries.save(row);
    const full = await this.entries.findOne({
      where: { id: saved.id },
      relations: ['autor'],
    });
    return this.serialize(full!);
  }

  private serialize(r: CollaborationEntry) {
    return {
      id: r.id,
      idActividad: r.idActividad,
      idProyecto: r.idProyecto,
      tipo: r.tipo,
      cuerpo: r.cuerpo,
      adjuntos: r.adjuntosJson ?? [],
      createdAt: r.createdAt.toISOString(),
      autor: r.autor
        ? { id: r.autor.id, nombre: r.autor.nombre, apellido: r.autor.apellido }
        : null,
    };
  }
}
