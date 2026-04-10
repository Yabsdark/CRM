import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Actividad } from '../../activities/entities/actividad.entity';
import { Project } from '../../projects/entities/project.entity';

@Entity('collaboration_entries')
export class CollaborationEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_actividad', type: 'uuid', nullable: true })
  idActividad: string | null;

  @ManyToOne(() => Actividad, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_actividad' })
  actividad: Actividad | null;

  @Column({ name: 'id_proyecto', type: 'uuid', nullable: true })
  idProyecto: string | null;

  @ManyToOne(() => Project, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_proyecto' })
  proyecto: Project | null;

  @Column({ name: 'id_autor', type: 'uuid' })
  idAutor: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_autor' })
  autor: User;

  /** COMMENT | INTERNAL_NOTE | EVIDENCE_META */
  @Column({ type: 'varchar', length: 32 })
  tipo: string;

  @Column({ type: 'text' })
  cuerpo: string;

  @Column({ name: 'adjuntos_json', type: 'jsonb', nullable: true })
  adjuntosJson: Record<string, unknown>[] | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
