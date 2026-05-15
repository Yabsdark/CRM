import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import type { IncidentState, IncidentType } from '../people.constants';

@Entity('people_hr_incidents')
export class HrIncident {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_autor', type: 'uuid' })
  idAutor: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_autor' })
  autor: User;

  @Column({ name: 'id_asignado', type: 'uuid', nullable: true })
  idAsignado: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'id_asignado' })
  asignado: User | null;

  @Column({ type: 'varchar', length: 24 })
  tipo: IncidentType;

  @Column({ type: 'varchar', length: 24 })
  estado: IncidentState;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'text' })
  descripcion: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
