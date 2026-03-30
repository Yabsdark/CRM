import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateCompanyDto {
  @IsString()
  razonSocial: string;

  @IsOptional()
  @IsString()
  nombreComercial?: string;

  @IsOptional()
  @IsString()
  rfcIdentificacionFiscal?: string;

  @IsOptional()
  @IsString()
  sectorIndustrial?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  condicionesPagoDias?: number;

  @IsOptional()
  @IsString()
  monedaBase?: string;

  @IsOptional()
  @IsUUID()
  idSocioResponsable?: string;

  @IsOptional()
  @IsUUID()
  idEmpresaMatriz?: string;
}
