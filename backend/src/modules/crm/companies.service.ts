import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { ProjectsService } from '../projects/projects.service';
import { Company } from './entities/company.entity';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company)
    private readonly repo: Repository<Company>,
    private readonly projects: ProjectsService,
  ) {}

  findAll(user: User) {
    const base = {
      order: { razonSocial: 'ASC' as const },
      relations: ['socioResponsable'],
    };
    if (user.rol === UserRole.RESPONSABLE) {
      return this.repo.find({
        ...base,
        where: { idSocioResponsable: user.id },
      });
    }
    return this.repo.find(base);
  }

  async findOne(id: string, user: User) {
    const c = await this.repo.findOne({
      where: { id },
      relations: ['socioResponsable', 'empresaMatriz', 'contactos'],
    });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
    if (
      user.rol === UserRole.RESPONSABLE &&
      c.idSocioResponsable !== user.id
    ) {
      throw new ForbiddenException('No tienes acceso a esta empresa');
    }
    return c;
  }

  async create(dto: CreateCompanyDto) {
    const row = this.repo.create({
      razonSocial: dto.razonSocial,
      nombreComercial: dto.nombreComercial ?? null,
      rfcIdentificacionFiscal: dto.rfcIdentificacionFiscal ?? null,
      sectorIndustrial: dto.sectorIndustrial ?? null,
      condicionesPagoDias: dto.condicionesPagoDias ?? 30,
      monedaBase: dto.monedaBase ?? 'MXN',
      idSocioResponsable: dto.idSocioResponsable ?? null,
      idEmpresaMatriz: dto.idEmpresaMatriz ?? null,
    });
    const saved = await this.repo.save(row);
    const pn = dto.proyectoNombre?.trim();
    if (pn && dto.proyectoFechaInicio && dto.proyectoFechaEntrega) {
      await this.projects.create({
        idEmpresa: saved.id,
        nombreProyecto: pn,
        tipoFacturacion: dto.proyectoTipoFacturacion ?? 'HONORARIOS',
        fechaInicio: dto.proyectoFechaInicio,
        fechaFinPlan: dto.proyectoFechaEntrega,
        presupuestoVenta: dto.proyectoCotizacion ?? 0,
        horasPlaneadasBase: 0,
        monedaPresupuesto: dto.proyectoMonedaPresupuesto ?? 'MXN',
      });
    }
    return saved;
  }

  async update(id: string, dto: UpdateCompanyDto) {
    const c = await this.repo.findOne({ where: { id } });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
    Object.assign(c, dto);
    return this.repo.save(c);
  }

  async remove(id: string) {
    const c = await this.repo.findOne({ where: { id } });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
    await this.repo.remove(c);
    return { deleted: true };
  }
}
