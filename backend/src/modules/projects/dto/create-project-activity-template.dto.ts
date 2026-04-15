import { ArrayMinSize, ArrayUnique, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateProjectActivityTemplateDto {
  @IsString()
  @MaxLength(180)
  nombre: string;

  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  catalogItemIds: string[];
}
