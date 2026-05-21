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
import { AssessmentQuestion } from './assessment-question.entity';

@Entity('knowledge_assessments')
export class KnowledgeAssessment {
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

  @Column({ name: 'puntaje_minimo', type: 'int', default: 80 })
  puntajeMinimo: number;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => AssessmentQuestion, (q) => q.assessment)
  preguntas: AssessmentQuestion[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
