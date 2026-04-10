import { IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

export class CreateActivityEstadoDefDto {
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'codigo debe ser MAYÚSCULAS, números y guiones bajos',
  })
  codigo: string;

  @IsString()
  @MaxLength(160)
  label: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  bgColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  textColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  dotColor?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orden?: number;
}
