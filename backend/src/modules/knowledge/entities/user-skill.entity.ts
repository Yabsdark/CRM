import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { ActivityCatalogItem } from '../../projects/entities/activity-catalog-item.entity';
import { KnowledgeAssessment } from './knowledge-assessment.entity';

@Entity('knowledge_user_skills')
@Unique(['idUsuario', 'idCatalogoActividad'])
export class UserSkill {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_usuario', type: 'uuid' })
  idUsuario: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: User;

  @Column({ name: 'id_catalogo_actividad', type: 'uuid' })
  idCatalogoActividad: string;

  @ManyToOne(() => ActivityCatalogItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_catalogo_actividad' })
  catalogoActividad: ActivityCatalogItem;

  @Column({ type: 'varchar', length: 30, default: 'BASICO' })
  nivel: string;

  @Column({ type: 'boolean', default: false })
  aprobado: boolean;

  @Column({ name: 'puntaje_ultimo', type: 'decimal', precision: 6, scale: 2, default: 0 })
  puntajeUltimo: string;

  @Column({ name: 'id_assessment', type: 'uuid', nullable: true })
  idAssessment: string | null;

  @ManyToOne(() => KnowledgeAssessment, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_assessment' })
  assessment: KnowledgeAssessment | null;

  @Column({ name: 'fecha_ultima_evaluacion', type: 'timestamptz', nullable: true })
  fechaUltimaEvaluacion: Date | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
