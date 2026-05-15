import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LEAVE_TYPES, type LeaveType } from '../people.constants';

export class CreateLeaveRequestDto {
  @IsDateString()
  fechaInicio: string;

  @IsDateString()
  fechaFin: string;

  @IsIn([...LEAVE_TYPES])
  tipo: LeaveType;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  motivo?: string | null;
}

export class ResolveLeaveDto {
  @IsIn(['APROBADA', 'RECHAZADA'])
  estado: 'APROBADA' | 'RECHAZADA';
}
