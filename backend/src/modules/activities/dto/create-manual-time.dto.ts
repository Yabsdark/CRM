import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateManualTimeDto {
  /** Día del trabajo (YYYY-MM-DD). */
  @IsDateString()
  fecha: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(24)
  horas: number;

  /** Contexto técnico de la sub-actividad al momento del registro. */
  @IsString()
  @IsNotEmpty()
  descripcionSubactividad: string;

  /** Trabajo puntual realizado durante este bloque de horas. */
  @IsString()
  @IsNotEmpty()
  descripcionTrabajo: string;
}
