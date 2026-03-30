import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from './entities/company.entity';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company)
    private readonly repo: Repository<Company>,
  ) {}

  findAll() {
    return this.repo.find({
      order: { razonSocial: 'ASC' },
      relations: ['socioResponsable'],
    });
  }

  async findOne(id: string) {
    const c = await this.repo.findOne({
      where: { id },
      relations: ['socioResponsable', 'empresaMatriz', 'contactos'],
    });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
    return c;
  }

  create(dto: CreateCompanyDto) {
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
    return this.repo.save(row);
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
