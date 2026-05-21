import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { KnowledgeAssessment } from './knowledge-assessment.entity';

@Entity('knowledge_assessment_attempts')
export class AssessmentAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_assessment', type: 'uuid' })
  idAssessment: string;

  @ManyToOne(() => KnowledgeAssessment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_assessment' })
  assessment: KnowledgeAssessment;

  @Column({ name: 'id_usuario', type: 'uuid' })
  idUsuario: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: User;

  @Column({ type: 'jsonb' })
  respuestas: Record<string, string>;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 0 })
  puntaje: string;

  @Column({ type: 'boolean', default: false })
  aprobado: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
