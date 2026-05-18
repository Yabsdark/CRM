import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';

export class AnalyticsSummaryQueryDto {
  @IsOptional()
  @IsUUID()
  idEmpresa?: string;

  @IsOptional()
  @IsUUID()
  idProyecto?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string;

  @IsOptional()
  @IsIn(['updated', 'created', 'due'])
  dateBasis?: 'updated' | 'created' | 'due';
}
