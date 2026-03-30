import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';

@Entity('supervisor_responsables')
@Unique(['idSupervisor', 'idResponsable'])
export class SupervisorResponsable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_supervisor', type: 'uuid' })
  idSupervisor: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_supervisor' })
  supervisor: User;

  @Column({ name: 'id_responsable', type: 'uuid' })
  idResponsable: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_responsable' })
  responsable: User;
}
