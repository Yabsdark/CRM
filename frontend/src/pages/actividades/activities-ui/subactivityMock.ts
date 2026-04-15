import type { Actividad } from '../../../lib/api';
import {
  isPastDueDate,
  parseHours,
} from '../activitiesDashboardSelectors';

export type SubactivityMock = {
  id: string;
  parentId: string;
  titulo: string;
  responsableLabel: string;
  estado: string;
  vencimientoIso: string;
  avancePct: number;
  horasPlan: number;
  horasReg: number;
};

export type SubactivityRollup = {
  total: number;
  completadas: number;
  pendientes: number;
  atrasadas: number;
};

function hash32(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const SUB_TEMPLATES = [
  'Validación documental',
  'Revisión de pólizas',
  'Conciliación bancaria',
  'Notas de auditoría',
  'Cierre de observaciones',
  'Entrega a cliente',
  'Seguimiento SAT',
  'Elaboración de anexos',
];

const SUB_ESTADOS = [
  'PENDIENTE',
  'EN_PROGRESO',
  'LISTO_REVISAR_A',
  'COMPLETADA',
] as const;

function isoAddDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function parentDeadline(a: Actividad): string {
  return a.revisionHasta ?? a.revisionDesde ?? a.inicioPlaneado;
}

/** Subactividades sintéticas deterministas (hasta backend soporte jerarquía real). */
export function buildMockSubactivities(a: Actividad): SubactivityMock[] {
  const h = hash32(`${a.id}|${a.titulo}`);
  const n = 2 + (h % 4);
  const parentDue = parentDeadline(a);
  const parentStart = a.inicioPlaneado || parentDue;
  const namesPool = [...SUB_TEMPLATES];
  for (let s = namesPool.length - 1; s > 0; s--) {
    const j = (h + s * 17) % (s + 1);
    [namesPool[s], namesPool[j]] = [namesPool[j], namesPool[s]];
  }

  const parentPlan = Math.max(0.5, parseHours(a.duracionEstimadaHoras));
  const slice = parentPlan / Math.max(n, 1);

  const out: SubactivityMock[] = [];
  for (let i = 0; i < n; i++) {
    const hi = hash32(`${a.id}|sub|${i}`);
    const estado = SUB_ESTADOS[hi % SUB_ESTADOS.length];
    const offset = -2 + (hi % 9);
    const due = isoAddDays(parentDue || parentStart, offset - (i % 3));
    const plan = Math.max(0.25, Math.round((slice * (0.65 + (hi % 40) / 100)) * 4) / 4);
    const reg =
      estado === 'COMPLETADA'
        ? plan
        : Math.min(plan, Math.round(plan * ((hi % 90) / 100) * 4) / 4);
    const avancePct =
      estado === 'COMPLETADA'
        ? 100
        : Math.min(99, Math.round((reg / Math.max(plan, 0.01)) * 100));

    const resp =
      a.responsable?.nombre && a.responsable?.apellido
        ? `${a.responsable.nombre} ${a.responsable.apellido}`
        : a.supervisorVista?.nombre && a.supervisorVista?.apellido
          ? `${a.supervisorVista.nombre} ${a.supervisorVista.apellido}`
          : 'Equipo';

    out.push({
      id: `${a.id}__mock_sub__${i}`,
      parentId: a.id,
      titulo: `${namesPool[i % namesPool.length]} · ${a.titulo.slice(0, 28)}${a.titulo.length > 28 ? '…' : ''}`,
      responsableLabel: resp,
      estado,
      vencimientoIso: due,
      avancePct,
      horasPlan: plan,
      horasReg: reg,
    });
  }
  return out;
}

export function summarizeSubactivities(subs: SubactivityMock[]): SubactivityRollup {
  let completadas = 0;
  let atrasadas = 0;
  for (const s of subs) {
    if (s.estado === 'COMPLETADA') completadas++;
    else if (isPastDueDate(s.vencimientoIso)) atrasadas++;
  }
  const pendientes = subs.length - completadas;
  return {
    total: subs.length,
    completadas,
    pendientes,
    atrasadas,
  };
}
