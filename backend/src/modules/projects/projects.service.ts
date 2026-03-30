import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../crm/entities/company.entity';
import { Project } from './entities/project.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly repo: Repository<Project>,
    @InjectRepository(Company)
    private readonly companies: Repository<Company>,
  ) {}

  async findAll(companyId?: string) {
    const q = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.empresa', 'e')
      .orderBy('p.fecha_inicio', 'DESC');
    if (companyId) {
      q.where('p.idEmpresa = :companyId', { companyId });
    }
    return q.getMany();
  }

  async findOne(id: string) {
    const p = await this.repo.findOne({
      where: { id },
      relations: ['empresa'],
    });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    return p;
  }

  async create(dto: CreateProjectDto) {
    const company = await this.companies.findOne({
      where: { id: dto.idEmpresa },
    });
    if (!company) {
      throw new NotFoundException('Empresa no encontrada');
    }
    const moneda = (dto.monedaPresupuesto ?? 'MXN').toUpperCase();
    const row = this.repo.create({
      idEmpresa: dto.idEmpresa,
      nombreProyecto: dto.nombreProyecto,
      tipoFacturacion: dto.tipoFacturacion,
      folioProyecto: dto.folioProyecto ?? null,
      presupuestoVenta: String(dto.presupuestoVenta ?? 0),
      monedaPresupuesto: moneda,
      horasPlaneadasBase: String(dto.horasPlaneadasBase ?? 0),
      fechaInicio: dto.fechaInicio,
      fechaFinPlan: dto.fechaFinPlan,
      estado: dto.estado ?? 'PLANIFICADO',
    });
    return this.repo.save(row);
  }

  async update(id: string, dto: UpdateProjectDto) {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) {
      throw new NotFoundException('Proyecto no encontrado');
    }
    if (dto.nombreProyecto !== undefined) {
      p.nombreProyecto = dto.nombreProyecto;
    }
    if (dto.estado !== undefined) {
      p.estado = dto.estado;
    }
    if (dto.tipoFacturacion !== undefined) {
      p.tipoFacturacion = dto.tipoFacturacion;
    }
    if (dto.presupuestoVenta !== undefined) {
      p.presupuestoVenta = String(dto.presupuestoVenta);
    }
    if (dto.horasPlaneadasBase !== undefined) {
      p.horasPlaneadasBase = String(dto.horasPlaneadasBase);
    }
    if (dto.fechaInicio !== undefined) {
      p.fechaInicio = dto.fechaInicio;
    }
    if (dto.fechaFinPlan !== undefined) {
      p.fechaFinPlan = dto.fechaFinPlan;
    }
    if (dto.monedaPresupuesto !== undefined) {
      p.monedaPresupuesto = dto.monedaPresupuesto.toUpperCase();
    }
    return this.repo.save(p);
  }
}
