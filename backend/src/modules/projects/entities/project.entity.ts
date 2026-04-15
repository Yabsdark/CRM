import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Company } from '../../crm/entities/company.entity';
import { User } from '../../auth/entities/user.entity';

@Entity('proyectos')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_empresa', type: 'uuid' })
  idEmpresa: string;

  @ManyToOne(() => Company, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'id_empresa' })
  empresa: Company;

  @Column({ name: 'folio_proyecto', type: 'varchar', length: 40, nullable: true, unique: true })
  folioProyecto: string | null;

  @Column({ name: 'nombre_proyecto', type: 'varchar', length: 180 })
  nombreProyecto: string;

  @Column({ name: 'id_supervisor_asignado', type: 'uuid', nullable: true })
  idSupervisorAsignado: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_supervisor_asignado' })
  supervisorAsignado: User | null;

  @Column({ type: 'varchar', length: 30, default: 'PLANIFICADO' })
  estado: string;

  @Column({ name: 'tipo_facturacion', type: 'varchar', length: 30 })
  tipoFacturacion: string;

  @Column({
    name: 'presupuesto_venta',
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
  })
  presupuestoVenta: string;

  /** ISO 4217 (ej. MXN, USD). */
  @Column({
    name: 'moneda_presupuesto',
    type: 'varchar',
    length: 10,
    default: 'MXN',
  })
  monedaPresupuesto: string;

  @Column({
    name: 'horas_planeadas_base',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  horasPlaneadasBase: string;

  @Column({ name: 'fecha_inicio', type: 'date' })
  fechaInicio: string;

  @Column({ name: 'fecha_fin_plan', type: 'date' })
  fechaFinPlan: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
