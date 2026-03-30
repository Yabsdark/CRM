import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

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

  /** Si indicas nombre de proyecto, se crea un proyecto ligado al cliente. */
  @IsOptional()
  @IsString()
  proyectoNombre?: string;

  @ValidateIf((o) => !!o.proyectoNombre?.trim())
  @IsDateString()
  proyectoFechaInicio?: string;

  @ValidateIf((o) => !!o.proyectoNombre?.trim())
  @IsDateString()
  proyectoFechaEntrega?: string;

  @ValidateIf((o) => !!o.proyectoNombre?.trim())
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  proyectoCotizacion?: number;

  @IsOptional()
  @IsString()
  proyectoTipoFacturacion?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/)
  proyectoMonedaPresupuesto?: string;
}
