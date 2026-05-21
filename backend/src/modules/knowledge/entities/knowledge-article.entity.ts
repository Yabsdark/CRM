import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ActivityCatalogItem } from '../../projects/entities/activity-catalog-item.entity';
import { User } from '../../auth/entities/user.entity';

@Entity('knowledge_articles')
export class KnowledgeArticle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_catalogo_actividad', type: 'uuid', nullable: true })
  idCatalogoActividad: string | null;

  @ManyToOne(() => ActivityCatalogItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_catalogo_actividad' })
  catalogoActividad: ActivityCatalogItem | null;

  @Column({ type: 'varchar', length: 180 })
  titulo: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  categoria: string | null;

  @Column({ type: 'text' })
  contenido: string;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'id_creado_por', type: 'uuid', nullable: true })
  idCreadoPor: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_creado_por' })
  creadoPor: User | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
