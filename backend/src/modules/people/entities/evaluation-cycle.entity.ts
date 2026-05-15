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
import { EvaluationTemplate } from './evaluation-template.entity';
import { EvaluationAssignment } from './evaluation-assignment.entity';
import type { EvalCycleState } from '../people.constants';

@Entity('people_eval_cycles')
export class EvaluationCycle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 160 })
  nombre: string;

  @Column({ type: 'varchar', length: 24 })
  estado: EvalCycleState;

  @Column({ name: 'id_template', type: 'uuid', nullable: true })
  idTemplate: string | null;

  @ManyToOne(() => EvaluationTemplate, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'id_template' })
  template: EvaluationTemplate | null;

  @Column({ name: 'fecha_inicio', type: 'date', nullable: true })
  fechaInicio: string | null;

  @Column({ name: 'fecha_fin', type: 'date', nullable: true })
  fechaFin: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => EvaluationAssignment, (a) => a.ciclo)
  asignaciones: EvaluationAssignment[];
}
