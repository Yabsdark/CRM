import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { KnowledgeAssessment } from './knowledge-assessment.entity';

@Entity('knowledge_assessment_questions')
export class AssessmentQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_assessment', type: 'uuid' })
  idAssessment: string;

  @ManyToOne(() => KnowledgeAssessment, (a) => a.preguntas, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'id_assessment' })
  assessment: KnowledgeAssessment;

  @Column({ type: 'text' })
  pregunta: string;

  @Column({ type: 'varchar', length: 30, default: 'MULTIPLE_CHOICE' })
  tipo: string;

  @Column({ type: 'jsonb', nullable: true })
  opciones: string[] | null;

  @Column({ name: 'respuesta_correcta', type: 'text', nullable: true })
  respuestaCorrecta: string | null;

  @Column({ type: 'int', default: 1 })
  puntos: number;

  @Column({ type: 'int', default: 0 })
  orden: number;
}
