import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateKnowledgeArticleDto {
  @IsOptional()
  @IsUUID()
  idCatalogoActividad?: string | null;

  @IsString()
  titulo: string;

  @IsOptional()
  @IsString()
  categoria?: string | null;

  @IsString()
  contenido: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version?: number;
}

export class ChecklistItemInputDto {
  @IsString()
  texto: string;

  @IsOptional()
  @IsString()
  evidenciaRequerida?: string | null;

  @IsOptional()
  @IsBoolean()
  obligatorio?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;
}

export class CreateChecklistTemplateDto {
  @IsOptional()
  @IsUUID()
  idCatalogoActividad?: string | null;

  @IsString()
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemInputDto)
  items?: ChecklistItemInputDto[];
}

export class AssessmentQuestionInputDto {
  @IsString()
  pregunta: string;

  @IsOptional()
  @IsString()
  tipo?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  opciones?: string[] | null;

  @IsOptional()
  @IsString()
  respuestaCorrecta?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  puntos?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;
}

export class CreateAssessmentDto {
  @IsOptional()
  @IsUUID()
  idCatalogoActividad?: string | null;

  @IsString()
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  puntajeMinimo?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssessmentQuestionInputDto)
  preguntas?: AssessmentQuestionInputDto[];
}

export class SubmitAssessmentAttemptDto {
  @IsObject()
  respuestas: Record<string, string>;
}
