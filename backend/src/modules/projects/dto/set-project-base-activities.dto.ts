import { ArrayUnique, IsUUID } from 'class-validator';

export class SetProjectBaseActivitiesDto {
  @ArrayUnique()
  @IsUUID('4', { each: true })
  catalogItemIds: string[];
}
