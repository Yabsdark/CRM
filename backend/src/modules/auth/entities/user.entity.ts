import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from '../../../common/enums/user-role.enum';

@Entity('usuarios_sistema')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'email_login', type: 'varchar', length: 150, unique: true })
  emailLogin: string;

  @Exclude()
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 80 })
  nombre: string;

  @Column({ type: 'varchar', length: 80 })
  apellido: string;

  @Column({ name: 'activo', type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'failed_login_attempts', type: 'int', default: 0 })
  failedLoginAttempts: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({
    type: 'varchar',
    length: 20,
    default: UserRole.RESPONSABLE,
  })
  rol: UserRole;

  /** Cotización honorarios por hora (MXN); solo Dirección / administración global editan. */
  @Column({
    name: 'tarifa_honorarios_hora',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  tarifaHonorariosHora: string | null;

  /** Área interna (p. ej. Auditoría, TI, Fiscal). Visible para Dirección / administración. */
  @Column({
    name: 'area',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  area: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** Session id from the validated JWT payload; not persisted in the DB row. */
  authSessionId?: string;
}
