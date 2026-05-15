import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { EvaluationCycle } from './evaluation-cycle.entity';
import { EvaluationResponse } from './evaluation-response.entity';
import type { EvalAssignmentState } from '../people.constants';

@Entity('people_eval_assignments')
@Unique(['idCiclo', 'idEvaluador', 'idEvaluado', 'periodoMes'])
export class EvaluationAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_ciclo', type: 'uuid' })
  idCiclo: string;

  @ManyToOne(() => EvaluationCycle, (c) => c.asignaciones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_ciclo' })
  ciclo: EvaluationCycle;

  @Column({ name: 'id_evaluador', type: 'uuid' })
  idEvaluador: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_evaluador' })
  evaluador: User;

  @Column({ name: 'id_evaluado', type: 'uuid' })
  idEvaluado: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_evaluado' })
  evaluado: User;

  /**
   * Primer día del mes de competencia (evaluación mensual).
   * DEFAULT: permite que synchronize añada NOT NULL sobre tablas ya pobladas;
   * las filas antiguas conviene alinear con el script `db:fix-periodo-mes`.
   */
  @Column({
    name: 'periodo_mes',
    type: 'date',
    default: () => 'CURRENT_DATE',
  })
  periodoMes: string;

  @Column({ type: 'varchar', length: 24 })
  estado: EvalAssignmentState;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  /** Momento en que la evaluación quedó registrada como enviada (SENT). */
  @Column({ name: 'fecha_evaluacion', type: 'timestamptz', nullable: true })
  fechaEvaluacion: Date | null;

  /** Última corrección de respuestas después del envío. */
  @Column({ name: 'respuestas_modificadas_at', type: 'timestamptz', nullable: true })
  respuestasModificadasAt: Date | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'fecha_baja', type: 'timestamptz', nullable: true })
  fechaBaja: Date | null;

  @Column({ name: 'motivo_baja', type: 'varchar', length: 500, nullable: true })
  motivoBaja: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => EvaluationResponse, (r) => r.asignacion)
  respuestas: EvaluationResponse[];
}
