import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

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
}
