import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

const TIPOS = [
  'ESTADO',
  'FECHAS',
  'PRESUPUESTO',
  'CIERRE_PROYECTO',
  'ACTIVIDAD_CRITICA',
] as const;

export class CreateApprovalDto {
  @IsIn(TIPOS)
  tipo: (typeof TIPOS)[number];

  @IsOptional()
  @IsUUID()
  idActividad?: string;

  @IsOptional()
  @IsUUID()
  idProyecto?: string;

  @IsObject()
  payload: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentarioSolicitud?: string;
}
