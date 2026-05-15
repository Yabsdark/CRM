import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { EvaluationTemplate } from './evaluation-template.entity';

@Entity('people_eval_criteria')
export class EvaluationCriterion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_template', type: 'uuid' })
  idTemplate: string;

  @ManyToOne(() => EvaluationTemplate, (t) => t.criterios, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_template' })
  template: EvaluationTemplate;

  @Column({ type: 'varchar', length: 120 })
  bloque: string;

  @Column({ type: 'text' })
  etiqueta: string;

  /** Fuente de evidencia / interpretación (modelo FED–SIGD); opcional en plantillas antiguas. */
  @Column({ name: 'texto_ayuda', type: 'text', nullable: true })
  textoAyuda: string | null;

  /** Peso relativo (p. ej. 1–100 o fracción); el front puede normalizar a %. */
  @Column({ type: 'decimal', precision: 8, scale: 2, default: 1 })
  peso: string;

  @Column({ type: 'int', default: 0 })
  orden: number;

  @Column({ name: 'escala_min', type: 'int', default: 1 })
  escalaMin: number;

  @Column({ name: 'escala_max', type: 'int', default: 5 })
  escalaMax: number;
}
