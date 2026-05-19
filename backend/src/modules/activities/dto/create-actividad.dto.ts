import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ACTIVITY_PRIORIDAD_VALUES } from '../../../common/enums/activity-prioridad.enum';

export class CreateActividadDto {
  @IsUUID()
  idEmpresa: string;

  @IsOptional()
  @IsUUID()
  idProyecto?: string | null;

  @IsOptional()
  @IsUUID()
  idActividadBaseProyecto?: string | null;

  @IsOptional()
  @IsUUID()
  idActividadPadre?: string | null;

  @IsString()
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  /** Obligatorio si supervisor/dirección crean para otro; si responsable se omite → él mismo */
  @IsOptional()
  @IsUUID()
  idResponsable?: string;

  /** Solo aplica si quien crea es RESPONSABLE: supervisor de equipo que revisará la actividad */
  @IsOptional()
  @IsUUID()
  idSupervisorAsignador?: string | null;

  @IsOptional()
  @IsBoolean()
  autoAsignada?: boolean;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  duracionEstimadaHoras: number;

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

  @IsDateString()
  inicioPlaneado: string;

  @IsOptional()
  @IsDateString()
  revisionDesde?: string | null;

  @IsOptional()
  @IsDateString()
  revisionHasta?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  costoEstimado?: number;

  @IsOptional()
  @IsIn(ACTIVITY_PRIORIDAD_VALUES)
  prioridad?: string;
}
