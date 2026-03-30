import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from './entities/contact.entity';
import { Company } from './entities/company.entity';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(Contact)
    private readonly repo: Repository<Contact>,
    @InjectRepository(Company)
    private readonly companies: Repository<Company>,
  ) {}

  async listByCompany(companyId: string) {
    await this.ensureCompany(companyId);
    return this.repo.find({
      where: { idEmpresa: companyId, activo: true },
      order: { esPrincipal: 'DESC', nombre: 'ASC' },
    });
  }

  async create(companyId: string, dto: CreateContactDto) {
    await this.ensureCompany(companyId);
    const row = this.repo.create({
      idEmpresa: companyId,
      nombre: dto.nombre,
      cargo: dto.cargo ?? null,
      correo: dto.correo ?? null,
      telefono: dto.telefono ?? null,
      esPrincipal: dto.esPrincipal ?? false,
    });
    return this.repo.save(row);
  }

  async update(id: string, dto: UpdateContactDto) {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException('Contacto no encontrado');
    }
    Object.assign(row, dto);
    return this.repo.save(row);
  }

  async remove(id: string, hard: boolean) {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException('Contacto no encontrado');
    }
    if (hard) {
      await this.repo.remove(row);
      return { deleted: true, mode: 'hard' as const };
    }
    row.activo = false;
    await this.repo.save(row);
    return { deleted: true, mode: 'baja' as const };
  }

  private async ensureCompany(id: string) {
    const c = await this.companies.findOne({ where: { id } });
    if (!c) {
      throw new NotFoundException('Empresa no encontrada');
    }
    return c;
  }
}
