import { IsOptional, IsString, MaxLength } from 'class-validator';

export class PatchAreaDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  area?: string | null;
}

