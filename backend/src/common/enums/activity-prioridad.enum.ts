export enum ActivityPrioridad {
  URGENTE = 'URGENTE',
  ALTA = 'ALTA',
  MEDIA = 'MEDIA',
  BAJA = 'BAJA',
}

export const ACTIVITY_PRIORIDAD_VALUES = Object.values(
  ActivityPrioridad,
) as ActivityPrioridad[];
