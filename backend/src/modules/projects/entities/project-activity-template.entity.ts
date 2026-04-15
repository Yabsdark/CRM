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

@Entity('plantillas_actividades_proyecto')
export class ProjectActivityTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 180 })
  nombre: string;

  /** Lista de IDs del catálogo de actividades base */
  @Column({ name: 'catalog_item_ids', type: 'uuid', array: true, default: [] })
  catalogItemIds: string[];

  @Column({ name: 'id_creado_por', type: 'uuid', nullable: true })
  idCreadoPor: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_creado_por' })
  creadoPor: User | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
