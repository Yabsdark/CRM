import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

const allowedReasons = ['manual', 'idle_timeout', 'expired', 'forced'] as const;

export class LogoutDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;

  @IsOptional()
  @IsString()
  @IsIn(allowedReasons)
  reason?: (typeof allowedReasons)[number];
}
