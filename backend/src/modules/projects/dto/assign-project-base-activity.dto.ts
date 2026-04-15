import { IsOptional, IsUUID } from 'class-validator';

export class AssignProjectBaseActivityDto {
  @IsUUID()
  idResponsable: string;

  @IsOptional()
  @IsUUID()
  idActividadSubactividad?: string;
}
