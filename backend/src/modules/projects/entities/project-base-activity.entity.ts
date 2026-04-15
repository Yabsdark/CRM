import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Project } from './project.entity';
import { ActivityCatalogItem } from './activity-catalog-item.entity';

@Entity('proyecto_actividades_base')
export class ProjectBaseActivity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_proyecto', type: 'uuid' })
  idProyecto: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_proyecto' })
  proyecto: Project;

  @Column({ name: 'id_catalogo_actividad', type: 'uuid', nullable: true })
  idCatalogoActividad: string | null;

  @ManyToOne(() => ActivityCatalogItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_catalogo_actividad' })
  catalogoActividad: ActivityCatalogItem | null;

  @Column({ type: 'varchar', length: 180 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden: number;

  @Column({ type: 'varchar', length: 30, default: 'APROBADA' })
  estado: string;

  @Column({ name: 'id_responsable', type: 'uuid', nullable: true })
  idResponsable: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_responsable' })
  responsable: User | null;

  @Column({ name: 'id_asignado_por', type: 'uuid', nullable: true })
  idAsignadoPor: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_asignado_por' })
  asignadoPor: User | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
