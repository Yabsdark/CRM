import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateActivityEstadoDefDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  label?: string;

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
