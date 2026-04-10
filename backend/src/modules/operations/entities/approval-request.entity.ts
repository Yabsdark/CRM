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

@Entity('approval_requests')
export class ApprovalRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40 })
  tipo: string;

  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estado: string;

  @Column({ name: 'nivel_requerido', type: 'varchar', length: 20 })
  nivelRequerido: string;

  @Column({ name: 'id_solicitante', type: 'uuid' })
  idSolicitante: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_solicitante' })
  solicitante: User;

  @Column({ name: 'id_resolutor', type: 'uuid', nullable: true })
  idResolutor: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_resolutor' })
  resolutor: User | null;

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

  @Column({ name: 'payload_json', type: 'jsonb', nullable: true })
  payloadJson: Record<string, unknown> | null;

  @Column({ name: 'comentario_solicitud', type: 'text', nullable: true })
  comentarioSolicitud: string | null;

  @Column({ name: 'comentario_resolucion', type: 'text', nullable: true })
  comentarioResolucion: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
