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
import { Company } from '../../crm/entities/company.entity';
import { Project } from '../../projects/entities/project.entity';
import { ActivityEstado } from '../../../common/enums/activity-estado.enum';
import { ActivityPrioridad } from '../../../common/enums/activity-prioridad.enum';
import { TimeEntry } from './time-entry.entity';

@Entity('actividades')
export class Actividad {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_empresa', type: 'uuid' })
  idEmpresa: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_empresa' })
  empresa: Company;

  @Column({ name: 'id_proyecto', type: 'uuid', nullable: true })
  idProyecto: string | null;

  @ManyToOne(() => Project, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_proyecto' })
  proyecto: Project | null;

  /** Actividad base del proyecto desde la que se generó esta actividad/subactividad operativa. */
  @Column({ name: 'id_actividad_base_proyecto', type: 'uuid', nullable: true })
  idActividadBaseProyecto: string | null;

  /** Referencia explícita al padre cuando el registro es una subactividad. */
  @Column({ name: 'id_actividad_padre', type: 'uuid', nullable: true })
  idActividadPadre: string | null;

  @Column({ type: 'varchar', length: 220 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'id_responsable', type: 'uuid' })
  idResponsable: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'id_responsable' })
  responsable: User;

  @Column({ name: 'id_supervisor_asignador', type: 'uuid', nullable: true })
  idSupervisorAsignador: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_supervisor_asignador' })
  supervisorAsignador: User | null;

  @Column({ name: 'auto_asignada', type: 'boolean', default: false })
  autoAsignada: boolean;

  @Column({
    name: 'duracion_estimada_horas',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  duracionEstimadaHoras: string;

  @Column({
    name: 'horas_capacitadas_empresa',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  horasCapacitadasEmpresa: string;

  @Column({
    name: 'horas_capacitadas_actividad',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  horasCapacitadasActividad: string;

  @Column({ name: 'inicio_planeado', type: 'date' })
  inicioPlaneado: string;

  @Column({ name: 'revision_desde', type: 'date', nullable: true })
  revisionDesde: string | null;

  @Column({ name: 'revision_hasta', type: 'date', nullable: true })
  revisionHasta: string | null;

  @Column({ name: 'fecha_inicio_real', type: 'timestamptz', nullable: true })
  fechaInicioReal: Date | null;

  @Column({
    type: 'varchar',
    length: 40,
    default: ActivityEstado.PENDIENTE,
  })
  estado: string;

  /** Solo subactividades (id_actividad_padre); null en actividades raíz. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  prioridad: ActivityPrioridad | null;

  /** Categoría operativa (p. ej. FISCAL, AUDITORIA). */
  @Column({ name: 'area', type: 'varchar', length: 80, nullable: true })
  area: string | null;

  /**
   * Co-responsables (ordenados); el primero se refleja en `idResponsable`.
   * Vacío o null en BD legada: se asume solo `idResponsable`.
   */
  @Column({ name: 'responsables_ids', type: 'uuid', array: true, nullable: true })
  responsablesIds: string[] | null;

  /** Supervisores asignados explícitamente (ordenados); el primero en `idSupervisorAsignador`. */
  @Column({ name: 'supervisores_ids', type: 'uuid', array: true, nullable: true })
  supervisoresIds: string[] | null;

  @Column({
    name: 'costo_estimado',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  costoEstimado: string | null;

  /**
   * Si no es null, el UI usa este valor como «disponible» en lugar de
   * (cupo de referencia − imputado). Permite nota manual por actividad.
   */
  @Column({
    name: 'presupuesto_disponible_manual',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  presupuestoDisponibleManual: string | null;

  @Column({ name: 'activo', type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => TimeEntry, (t) => t.actividad)
  registrosTiempo: TimeEntry[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
