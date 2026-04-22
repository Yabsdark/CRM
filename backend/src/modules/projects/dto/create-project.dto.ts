import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateProjectDto {
  @IsUUID()
  idEmpresa: string;

  @IsString()
  nombreProyecto: string;

  @IsString()
  tipoFacturacion: string;

  @IsOptional()
  @IsString()
  folioProyecto?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  presupuestoVenta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  horasPlaneadasBase?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, {
    message: 'monedaPresupuesto debe ser un código ISO 4217 de 3 letras',
  })
  monedaPresupuesto?: string;

  @IsDateString()
  fechaInicio: string;

  @IsDateString()
  fechaFinPlan: string;

  @IsOptional()
  @IsString()
  estado?: string;

  @IsOptional()
  @IsUUID()
  idSupervisorAsignado?: string;

  /** Si se indica, las actividades semilla usan a este usuario como responsable (debe ser rol RESPONSABLE). */
  @IsOptional()
  @IsUUID()
  idResponsableInicial?: string;

  @IsOptional()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  selectedActivityCatalogIds?: string[];

  @IsOptional()
  @ValidateIf((x: CreateProjectDto) => !x.selectedActivityCatalogIds?.length)
  @IsUUID()
  activityTemplateId?: string;

  @IsOptional()
  @IsString()
  saveActivityTemplateName?: string;
}
