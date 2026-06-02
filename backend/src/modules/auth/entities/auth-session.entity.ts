import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('auth_sessions')
@Index(['userId', 'revokedAt'])
export class AuthSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    name: 'refresh_token_hash',
    type: 'varchar',
    length: 128,
    unique: true,
  })
  refreshTokenHash: string;

  @Column({ name: 'session_started_at', type: 'timestamptz' })
  sessionStartedAt: Date;

  @Column({ name: 'absolute_expires_at', type: 'timestamptz' })
  absoluteExpiresAt: Date;

  @Column({ name: 'last_activity_at', type: 'timestamptz' })
  lastActivityAt: Date;

  @Column({ name: 'last_refresh_at', type: 'timestamptz', nullable: true })
  lastRefreshAt: Date | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'logout_reason', type: 'varchar', length: 40, nullable: true })
  logoutReason: string | null;

  @Column({ name: 'login_ip', type: 'varchar', length: 120, nullable: true })
  loginIp: string | null;

  @Column({
    name: 'login_user_agent',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  loginUserAgent: string | null;

  @Column({ name: 'logout_ip', type: 'varchar', length: 120, nullable: true })
  logoutIp: string | null;

  @Column({
    name: 'logout_user_agent',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  logoutUserAgent: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
