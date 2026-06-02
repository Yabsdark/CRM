import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestBackupDto {
  @IsOptional()
  @IsString()
  @IsIn(['FULL', 'INCREMENTAL'])
  kind?: string;
}

export class RequestRestoreDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  targetReference: string;

  @IsString()
  @IsIn(['RESTORE'])
  confirmationText: string;
}
