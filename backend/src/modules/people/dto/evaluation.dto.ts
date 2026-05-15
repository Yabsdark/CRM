import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EVAL_CYCLE_STATES, type EvalCycleState } from '../people.constants';

export class CriterionInputDto {
  @IsString()
  @MaxLength(120)
  bloque: string;

  @IsString()
  @MinLength(1)
  etiqueta: string;

  @IsOptional()
  @Min(0)
  peso?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  orden?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  escalaMin?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  escalaMax?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  textoAyuda?: string | null;
}

export class CreateEvaluationTemplateDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nombre: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CriterionInputDto)
  criterios: CriterionInputDto[];
}

export class CreateEvaluationCycleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nombre: string;

  @IsOptional()
  @IsUUID()
  idTemplate?: string | null;

  @IsOptional()
  @IsIn([...EVAL_CYCLE_STATES])
  estado?: EvalCycleState;

  @IsOptional()
  @IsDateString()
  fechaInicio?: string | null;

  @IsOptional()
  @IsDateString()
  fechaFin?: string | null;
}

export class PatchEvaluationCycleDto {
  @IsOptional()
  @IsIn([...EVAL_CYCLE_STATES])
  estado?: EvalCycleState;

  @IsOptional()
  @IsUUID()
  idTemplate?: string | null;

  @IsOptional()
  @IsDateString()
  fechaInicio?: string | null;

  @IsOptional()
  @IsDateString()
  fechaFin?: string | null;
}

export class CreateAssignmentDto {
  /** Si se omite, se usa el ciclo mensual FED automático del servidor. */
  @IsOptional()
  @IsUUID()
  idCiclo?: string;

  @IsUUID()
  idEvaluado: string;

  @IsOptional()
  @IsUUID()
  idEvaluador?: string;

  /** Mes de competencia (YYYY-MM-DD, típicamente día 1 del mes). Si se omite, mes calendario actual. */
  @IsOptional()
  @IsDateString()
  periodoMes?: string;
}

export class PatchAssignmentBajaDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivoBaja?: string | null;
}

export class ResponseItemDto {
  @IsUUID()
  idCriterio: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  score: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentario?: string | null;
}

export class SaveResponsesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ResponseItemDto)
  items: ResponseItemDto[];
}
