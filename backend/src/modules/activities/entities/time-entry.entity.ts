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

  /** Descripción técnica de la sub-actividad capturada al registrar horas. */
  @Column({ name: 'descripcion_subactividad', type: 'text', nullable: true })
  descripcionSubactividad: string | null;

  /** Descripción específica del trabajo realizado en el bloque registrado. */
  @Column({ name: 'descripcion_trabajo', type: 'text', nullable: true })
  descripcionTrabajo: string | null;

  /** Snapshot de la tarifa por hora usada para calcular costo del registro. */
  @Column({
    name: 'tarifa_hora_snapshot',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  tarifaHoraSnapshot: string | null;

  /** Costo total calculado del registro (horas x tarifa snapshot). */
  @Column({
    name: 'costo_total',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  costoTotal: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
