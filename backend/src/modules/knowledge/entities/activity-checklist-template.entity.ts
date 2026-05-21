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
import { ActivityCatalogItem } from '../../projects/entities/activity-catalog-item.entity';
import { ChecklistItem } from './checklist-item.entity';

@Entity('knowledge_checklist_templates')
export class ActivityChecklistTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_catalogo_actividad', type: 'uuid', nullable: true })
  idCatalogoActividad: string | null;

  @ManyToOne(() => ActivityCatalogItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_catalogo_actividad' })
  catalogoActividad: ActivityCatalogItem | null;

  @Column({ type: 'varchar', length: 180 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => ChecklistItem, (item) => item.template)
  items: ChecklistItem[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
