import { IsBoolean } from 'class-validator';

export class PatchActivoDto {
  @IsBoolean()
  activo!: boolean;
}

