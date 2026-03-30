import { IsUUID } from 'class-validator';

export class LinkDto {
  @IsUUID()
  supervisorId: string;

  @IsUUID()
  responsableId: string;
}
