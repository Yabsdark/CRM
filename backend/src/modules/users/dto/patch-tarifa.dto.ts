import { Type } from 'class-transformer';
import { IsNumber, IsOptional, Min } from 'class-validator';

export class PatchTarifaDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  tarifaHonorariosHora?: number | null;
}
