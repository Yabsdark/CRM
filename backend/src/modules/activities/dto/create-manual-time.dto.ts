import { Type } from 'class-transformer';
import { IsDateString, IsNumber, Max, Min } from 'class-validator';

export class CreateManualTimeDto {
  /** Día del trabajo (YYYY-MM-DD). */
  @IsDateString()
  fecha: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(24)
  horas: number;
}
