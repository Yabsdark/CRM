import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  INCIDENT_STATES,
  INCIDENT_TYPES,
  type IncidentState,
  type IncidentType,
} from '../people.constants';

export class CreateIncidentDto {
  @IsIn([...INCIDENT_TYPES])
  tipo: IncidentType;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  titulo: string;

  @IsString()
  @MinLength(1)
  descripcion: string;

  @IsOptional()
  @IsUUID()
  idAsignado?: string | null;
}

export class UpdateIncidentDto {
  @IsOptional()
  @IsIn([...INCIDENT_STATES])
  estado?: IncidentState;

  @IsOptional()
  @IsUUID()
  idAsignado?: string | null;
}
