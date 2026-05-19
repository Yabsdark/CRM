import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';
import { ACTIVITY_PRIORIDAD_VALUES } from '../../../common/enums/activity-prioridad.enum';

export class UpdateActividadDto {
  @IsOptional()
  @IsString()
  titulo?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  duracionEstimadaHoras?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  horasCapacitadasEmpresa?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  horasCapacitadasActividad?: number;

  @IsOptional()
  @IsDateString()
  inicioPlaneado?: string;

  @IsOptional()
  @IsDateString()
  revisionDesde?: string | null;

  @IsOptional()
  @IsDateString()
  revisionHasta?: string | null;

  @IsOptional()
  @IsString()
  estado?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  area?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  costoEstimado?: number;

  /** Nota manual de disponible; `null` quita el override y se usa el calculado. */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null) return null;
    if (value === undefined || value === '') return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsNumber()
  @Min(0)
  presupuestoDisponibleManual?: number | null;

  @IsOptional()
  @IsUUID()
  idResponsable?: string;

  /** Lista de responsables (multi); el primero es el responsable principal. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  responsablesIds?: string[];

  /** Lista de supervisores asignados; vacío quita supervisores explícitos. */
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  supervisoresIds?: string[];

  /** `null` quita al supervisor asignador. */
  @IsOptional()
  @ValidateIf((_, v) => v != null)
  @IsUUID()
  idSupervisorAsignador?: string | null;

  @IsOptional()
  @IsIn(ACTIVITY_PRIORIDAD_VALUES)
  prioridad?: string;
}
