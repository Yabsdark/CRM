import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { EvaluationCriterion } from './evaluation-criterion.entity';
import { EvaluationAssignment } from './evaluation-assignment.entity';

@Entity('people_eval_responses')
@Unique(['idAsignacion', 'idCriterio'])
export class EvaluationResponse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_asignacion', type: 'uuid' })
  idAsignacion: string;

  @ManyToOne(() => EvaluationAssignment, (a) => a.respuestas, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'id_asignacion' })
  asignacion: EvaluationAssignment;

  @Column({ name: 'id_criterio', type: 'uuid' })
  idCriterio: string;

  @ManyToOne(() => EvaluationCriterion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_criterio' })
  criterio: EvaluationCriterion;

  @Column({ type: 'int' })
  score: number;

  @Column({ type: 'text', nullable: true })
  comentario: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
