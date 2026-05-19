import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ACTIVITY_PRIORIDAD_VALUES } from '../../../common/enums/activity-prioridad.enum';

export class CreateBaseActivitySubactivityDto {
  @IsOptional()
  @IsUUID()
  idActividadPadre?: string;

  @IsString()
  @MaxLength(220)
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsUUID()
  idResponsable: string;

  @IsOptional()
  @IsIn(ACTIVITY_PRIORIDAD_VALUES)
  prioridad?: string;
}
