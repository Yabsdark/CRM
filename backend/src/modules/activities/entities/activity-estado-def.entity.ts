import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Catálogo global de estados de actividad (código, etiqueta y colores UI). */
@Entity('activity_estado_def')
export class ActivityEstadoDef {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  codigo: string;

  @Column({ type: 'varchar', length: 160 })
  label: string;

  @Column({ name: 'bg_color', type: 'varchar', length: 16, nullable: true })
  bgColor: string | null;

  @Column({ name: 'text_color', type: 'varchar', length: 16, nullable: true })
  textColor: string | null;

  @Column({ name: 'dot_color', type: 'varchar', length: 16, nullable: true })
  dotColor: string | null;

  @Column({ type: 'int', default: 0 })
  orden: number;

  /** Si true, no se puede eliminar (estándar del sistema). */
  @Column({ name: 'es_sistema', type: 'boolean', default: false })
  esSistema: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
