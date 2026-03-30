import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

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
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  costoEstimado?: number;
}
