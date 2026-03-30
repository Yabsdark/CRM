import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Contact } from './contact.entity';

@Entity('empresas')
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'razon_social', type: 'varchar', length: 180 })
  razonSocial: string;

  @Column({ name: 'nombre_comercial', type: 'varchar', length: 180, nullable: true })
  nombreComercial: string | null;

  @Column({
    name: 'rfc_identificacion_fiscal',
    type: 'varchar',
    length: 30,
    nullable: true,
    unique: true,
  })
  rfcIdentificacionFiscal: string | null;

  @Column({ name: 'sector_industrial', type: 'varchar', length: 80, nullable: true })
  sectorIndustrial: string | null;

  @Column({ name: 'condiciones_pago_dias', type: 'int', default: 30 })
  condicionesPagoDias: number;

  @Column({ name: 'moneda_base', type: 'varchar', length: 10, default: 'MXN' })
  monedaBase: string;

  @Column({ name: 'id_socio_responsable', type: 'uuid', nullable: true })
  idSocioResponsable: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_socio_responsable' })
  socioResponsable: User | null;

  @Column({ name: 'id_empresa_matriz', type: 'uuid', nullable: true })
  idEmpresaMatriz: string | null;

  @ManyToOne(() => Company, (c) => c.subsidiarias, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_empresa_matriz' })
  empresaMatriz: Company | null;

  @OneToMany(() => Company, (c) => c.empresaMatriz)
  subsidiarias: Company[];

  @Column({ name: 'estatus_cliente', type: 'varchar', length: 30, default: 'ACTIVO' })
  estatusCliente: string;

  @OneToMany(() => Contact, (c) => c.empresa)
  contactos: Contact[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
