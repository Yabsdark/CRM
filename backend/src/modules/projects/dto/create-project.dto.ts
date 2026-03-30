import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateProjectDto {
  @IsUUID()
  idEmpresa: string;

  @IsString()
  nombreProyecto: string;

  @IsString()
  tipoFacturacion: string;

  @IsOptional()
  @IsString()
  folioProyecto?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  presupuestoVenta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  horasPlaneadasBase?: number;

  @IsDateString()
  fechaInicio: string;

  @IsDateString()
  fechaFinPlan: string;

  @IsOptional()
  @IsString()
  estado?: string;
}
