import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ActivityChecklistTemplate } from './activity-checklist-template.entity';

@Entity('knowledge_checklist_items')
export class ChecklistItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_template', type: 'uuid' })
  idTemplate: string;

  @ManyToOne(() => ActivityChecklistTemplate, (template) => template.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'id_template' })
  template: ActivityChecklistTemplate;

  @Column({ type: 'text' })
  texto: string;

  @Column({ name: 'evidencia_requerida', type: 'text', nullable: true })
  evidenciaRequerida: string | null;

  @Column({ type: 'boolean', default: true })
  obligatorio: boolean;

  @Column({ type: 'int', default: 0 })
  orden: number;
}
