import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityEstado } from '../../common/enums/activity-estado.enum';
import { ActivityEstadoDef } from './entities/activity-estado-def.entity';
import { CreateActivityEstadoDefDto } from './dto/create-activity-estado-def.dto';
import { UpdateActivityEstadoDefDto } from './dto/update-activity-estado-def.dto';

function labelFromCodigo(codigo: string): string {
  return codigo.replace(/_/g, ' ');
}

/** Colores por defecto (alineados con el frontend histórico). */
const DEFAULT_STYLES: Record<
  string,
  { bg: string; fg: string; dot: string }
> = {
  PENDIENTE: { bg: '#ede9fe', fg: '#5b21b6', dot: '#7c3aed' },
  EN_PROGRESO: { bg: '#dbeafe', fg: '#1d4ed8', dot: '#2563eb' },
  LISTO_REVISAR_A: { bg: '#fef3c7', fg: '#b45309', dot: '#d97706' },
  LISTO_REVISAR_B: { bg: '#ffedd5', fg: '#c2410c', dot: '#ea580c' },
  COMPLETADA: { bg: '#d1fae5', fg: '#047857', dot: '#059669' },
  DADA_BAJA: { bg: '#f3f4f6', fg: '#6b7280', dot: '#9ca3af' },
};

@Injectable()
export class ActivityEstadoCatalogService implements OnModuleInit {
  constructor(
    @InjectRepository(ActivityEstadoDef)
    private readonly repo: Repository<ActivityEstadoDef>,
  ) {}

  async onModuleInit() {
    await this.ensureSeed();
  }

  private async ensureSeed() {
    const ordenBase = Object.values(ActivityEstado);
    for (let i = 0; i < ordenBase.length; i++) {
      const codigo = ordenBase[i];
      const exists = await this.repo.findOne({ where: { codigo } });
      if (exists) continue;
      const st = DEFAULT_STYLES[codigo] ?? {
        bg: '#f3f4f6',
        fg: '#374151',
        dot: '#6b7280',
      };
      await this.repo.save({
        codigo,
        label: labelFromCodigo(codigo),
        bgColor: st.bg,
        textColor: st.fg,
        dotColor: st.dot,
        orden: i,
        esSistema: true,
      });
    }
  }

  async findAll(): Promise<ActivityEstadoDef[]> {
    return this.repo.find({
      order: { orden: 'ASC', codigo: 'ASC' },
    });
  }

  /** Indica si el código existe en el catálogo (incluye estados de sistema y personalizados). */
  async existsByCodigo(codigo: string): Promise<boolean> {
    const row = await this.repo.findOne({
      where: { codigo },
      select: ['codigo'],
    });
    return !!row;
  }

  async create(dto: CreateActivityEstadoDefDto): Promise<ActivityEstadoDef> {
    const dup = await this.repo.findOne({ where: { codigo: dto.codigo } });
    if (dup) {
      throw new ConflictException(`Ya existe el estado ${dto.codigo}`);
    }
    const st = DEFAULT_STYLES[dto.codigo];
    const row = this.repo.create({
      codigo: dto.codigo,
      label: dto.label,
      bgColor: dto.bgColor ?? st?.bg ?? '#f3f4f6',
      textColor: dto.textColor ?? st?.fg ?? '#374151',
      dotColor: dto.dotColor ?? st?.dot ?? '#6b7280',
      orden: dto.orden ?? 100,
      esSistema: false,
    });
    return this.repo.save(row);
  }

  async update(
    codigo: string,
    dto: UpdateActivityEstadoDefDto,
  ): Promise<ActivityEstadoDef> {
    const row = await this.repo.findOne({ where: { codigo } });
    if (!row) {
      throw new NotFoundException(`Estado ${codigo} no encontrado`);
    }
    if (dto.label !== undefined) row.label = dto.label;
    if (dto.bgColor !== undefined) row.bgColor = dto.bgColor;
    if (dto.textColor !== undefined) row.textColor = dto.textColor;
    if (dto.dotColor !== undefined) row.dotColor = dto.dotColor;
    if (dto.orden !== undefined) row.orden = dto.orden;
    return this.repo.save(row);
  }

  async remove(codigo: string): Promise<void> {
    const row = await this.repo.findOne({ where: { codigo } });
    if (!row) {
      throw new NotFoundException(`Estado ${codigo} no encontrado`);
    }
    if (row.esSistema) {
      throw new ForbiddenException('No se pueden eliminar estados del sistema');
    }
    await this.repo.remove(row);
  }
}
