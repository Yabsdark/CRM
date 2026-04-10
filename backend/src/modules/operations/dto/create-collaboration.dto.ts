import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const TIPOS = ['COMMENT', 'INTERNAL_NOTE', 'EVIDENCE_META'] as const;

export class CreateCollaborationDto {
  @IsIn(TIPOS)
  tipo: (typeof TIPOS)[number];

  @IsString()
  @MaxLength(8000)
  cuerpo: string;

  @IsOptional()
  @IsArray()
  adjuntos?: Record<string, unknown>[];
}
