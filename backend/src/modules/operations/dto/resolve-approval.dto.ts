import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveApprovalDto {
  @IsIn(['APROBADA', 'RECHAZADA'])
  decision: 'APROBADA' | 'RECHAZADA';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentarioResolucion?: string;
}
