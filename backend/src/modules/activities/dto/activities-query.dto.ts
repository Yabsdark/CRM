import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export type ActivitiesSortField =
  | 'vencimiento'
  | 'inicio'
  | 'prioridad'
  | 'estado'
  | 'cliente'
  | 'proyecto'
  | 'horas_reg'
  | 'plan'
  | 'eco_disp';

export class ActivitiesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @IsOptional()
  @IsIn([
    'vencimiento',
    'inicio',
    'prioridad',
    'estado',
    'cliente',
    'proyecto',
    'horas_reg',
    'plan',
    'eco_disp',
  ])
  sort?: ActivitiesSortField = 'vencimiento';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsUUID()
  idEmpresa?: string;

  @IsOptional()
  @IsUUID()
  idProyecto?: string;

  @IsOptional()
  @IsUUID()
  idActividadBaseProyecto?: string;

  @IsOptional()
  @IsString()
  estado?: string;

  @IsOptional()
  @IsIn(['atrasadas', 'criticas'])
  urgencia?: 'atrasadas' | 'criticas';

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  vence14?: boolean;
}
