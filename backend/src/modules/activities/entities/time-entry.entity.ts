import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Actividad } from './actividad.entity';

@Entity('registro_tiempo_actividad')
export class TimeEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_actividad', type: 'uuid' })
  idActividad: string;

  @ManyToOne(() => Actividad, (a) => a.registrosTiempo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_actividad' })
  actividad: Actividad;

  @Column({ name: 'id_usuario', type: 'uuid' })
  idUsuario: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: User;

  @Column({ name: 'inicio_at', type: 'timestamptz' })
  inicioAt: Date;

  @Column({ name: 'fin_at', type: 'timestamptz', nullable: true })
  finAt: Date | null;

  /** Segundos trabajados (null si el temporizador sigue abierto) */
  @Column({ name: 'duracion_segundos', type: 'int', nullable: true })
  duracionSegundos: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
