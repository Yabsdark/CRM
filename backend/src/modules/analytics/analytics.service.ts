import { Injectable } from '@nestjs/common';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../auth/entities/user.entity';
import { ActivitiesService } from '../activities/activities.service';
import { AnalyticsSummaryQueryDto } from './dto/analytics-summary-query.dto';

type ActivityRow = Awaited<
  ReturnType<ActivitiesService['findAll']>
>[number];

function parseHours(n: string | number | undefined | null): number {
  if (n === undefined || n === null || n === '') return 0;
  const x = typeof n === 'string' ? parseFloat(n) : Number(n);
  return Number.isFinite(x) ? x : 0;
}

function parseMoney(n: string | number | null | undefined): number | null {
  if (n === undefined || n === null || n === '') return null;
  if (typeof n === 'number') return Number.isFinite(n) && n > 0 ? n : null;
  const cleaned = String(n).trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;
  const parsed = parseFloat(cleaned.replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function activityExplicitCosto(a: ActivityRow): number | null {
  const raw = (a as ActivityRow & { costoEstimado?: string | null })
    .costoEstimado;
  return parseMoney(raw);
}

function activityRefMs(
  a: ActivityRow,
  basis: 'updated' | 'created' | 'due',
): number | null {
  if (basis === 'updated') {
    const s = a.updatedAt ?? a.createdAt ?? a.inicioPlaneado;
    if (!s) return null;
    const t = new Date(s).getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (basis === 'created') {
    const s = a.createdAt ?? a.inicioPlaneado;
    if (!s) return null;
    const t = new Date(s).getTime();
    return Number.isNaN(t) ? null : t;
  }
  const due = a.revisionHasta ?? a.revisionDesde;
  if (!due) return null;
  const t = new Date(`${due}T12:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

function activityInRange(
  a: ActivityRow,
  fromMs: number | null,
  toMs: number | null,
  basis: 'updated' | 'created' | 'due',
): boolean {
  if (fromMs === null && toMs === null) return true;
  const ms = activityRefMs(a, basis);
  if (ms === null) return false;
  if (fromMs !== null && ms < fromMs) return false;
  if (toMs !== null && ms > toMs) return false;
  return true;
}

type ProyectoEcon = NonNullable<ActivityRow['proyecto']> & {
  presupuestoVenta?: string;
  horasPlaneadasBase?: string;
};

function projectBudgetHours(proyecto: ProyectoEcon, tasks: ActivityRow[]): number {
  const base = proyecto.horasPlaneadasBase;
  if (base != null && base !== '') {
    const p = parseHours(base);
    if (p > 0) return p;
  }
  let plan = 0;
  for (const t of tasks) {
    plan += parseHours(t.duracionEstimadaHoras);
  }
  return plan;
}

function activityReferenceCosto(
  a: ActivityRow,
  lookup: ActivityRow[],
): number | null {
  const explicit = activityExplicitCosto(a);
  if (explicit !== null) return explicit;
  const pid = a.idProyecto;
  if (!pid) return null;
  const tasks = lookup.filter(
    (x) => x.idProyecto === pid && x.activo !== false,
  );
  if (tasks.length === 0) return null;
  const proyectoRaw =
    a.proyecto ?? tasks.find((t) => t.proyecto)?.proyecto ?? null;
  if (!proyectoRaw) return null;
  const proyecto = proyectoRaw as ProyectoEcon;
  const cotizadoProyecto = parseMoney(proyecto.presupuestoVenta);
  if (cotizadoProyecto === null || cotizadoProyecto <= 0) {
    let sum = 0;
    for (const t of tasks) {
      const c = activityExplicitCosto(t);
      if (c !== null) sum += c;
    }
    if (sum <= 0) return null;
    const budgetH = projectBudgetHours(proyecto, tasks);
    const plan = parseHours(a.duracionEstimadaHoras);
    if (budgetH <= 0 || plan <= 0) return null;
    return (plan / budgetH) * sum;
  }
  const budgetH = projectBudgetHours(proyecto, tasks);
  const plan = parseHours(a.duracionEstimadaHoras);
  if (budgetH <= 0 || plan <= 0) return null;
  return (plan / budgetH) * cotizadoProyecto;
}

function canSeeCosts(rol: string): boolean {
  return rol === UserRole.DIRECCION || rol === UserRole.SUPERADMIN;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly activities: ActivitiesService) {}

  async getSummary(user: User, query: AnalyticsSummaryQueryDto) {
    const all = await this.activities.findAll(user, false);
    const basis = query.dateBasis ?? 'updated';
    const fromMs = query.dateFrom
      ? new Date(`${query.dateFrom}T00:00:00`).getTime()
      : null;
    const toMs = query.dateTo
      ? new Date(`${query.dateTo}T23:59:59.999`).getTime()
      : null;

    let filtered = all;
    if (query.idEmpresa) {
      filtered = filtered.filter((a) => a.idEmpresa === query.idEmpresa);
    }
    if (query.idProyecto) {
      filtered = filtered.filter((a) => a.proyecto?.id === query.idProyecto);
    }
    if (fromMs !== null || toMs !== null) {
      filtered = filtered.filter((a) =>
        activityInRange(a, fromMs, toMs, basis),
      );
    }

    const canEcon = canSeeCosts(user.rol);
    const kpis = this.computeKpis(filtered, all, canEcon);
    const byEstado = this.statusDistribution(filtered);
    const hoursCompare = this.hoursCompare(filtered);
    const monthlyTrend = this.monthlyTrend(filtered, basis, canEcon);

    const empresaMap = new Map<string, string>();
    const proyectoMap = new Map<string, { label: string; idEmpresa: string }>();
    for (const a of all) {
      if (!empresaMap.has(a.idEmpresa)) {
        empresaMap.set(
          a.idEmpresa,
          a.empresa?.razonSocial?.trim() || 'Cliente',
        );
      }
      const pid = a.proyecto?.id;
      if (pid && !proyectoMap.has(pid)) {
        proyectoMap.set(pid, {
          label: a.proyecto?.nombreProyecto ?? pid,
          idEmpresa: a.idEmpresa,
        });
      }
    }

    const costByEmpresa: { id: string; name: string; cost: number }[] = [];
    if (canEcon) {
      const m = new Map<string, { name: string; cost: number }>();
      for (const a of filtered) {
        const id = a.idEmpresa;
        const name = a.empresa?.razonSocial?.trim() || 'Cliente';
        const cot = activityReferenceCosto(a, all) ?? 0;
        const r = m.get(id);
        if (r) {
          r.cost += cot;
        } else {
          m.set(id, { name: name.slice(0, 22), cost: cot });
        }
      }
      costByEmpresa.push(
        ...[...m.entries()]
          .map(([id, v]) => ({ id, name: v.name, cost: v.cost }))
          .filter((x) => x.cost > 0)
          .sort((a, b) => b.cost - a.cost)
          .slice(0, 10)
          .map((x) => ({
            ...x,
            cost: Math.round(x.cost * 100) / 100,
          })),
      );
    }

    return {
      activityCount: filtered.length,
      kpis,
      byEstado,
      hoursCompare,
      monthlyTrend,
      costByEmpresa,
      filterOptions: {
        empresas: [...empresaMap.entries()]
          .map(([id, label]) => ({ id, label }))
          .sort((a, b) => a.label.localeCompare(b.label, 'es')),
        proyectos: [...proyectoMap.entries()]
          .map(([id, v]) => ({
            id,
            label: v.label,
            idEmpresa: v.idEmpresa,
          }))
          .sort((a, b) => a.label.localeCompare(b.label, 'es')),
      },
    };
  }

  private computeKpis(
    acts: ActivityRow[],
    lookup: ActivityRow[],
    canEcon: boolean,
  ) {
    let atrasadas = 0;
    let porVencer = 0;
    let hReg = 0;
    let hPlan = 0;
    let cotSum = 0;
    let dispApprox = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const a of acts) {
      hReg += a.horasRegistradas ?? 0;
      hPlan += parseHours(a.duracionEstimadaHoras);
      if (a.estado !== 'COMPLETADA' && a.estado !== 'DADA_BAJA') {
        const due = a.revisionHasta ?? a.revisionDesde;
        if (due) {
          const d = new Date(`${due}T12:00:00`);
          d.setHours(0, 0, 0, 0);
          if (d < today) atrasadas += 1;
          else {
            const days = Math.round(
              (d.getTime() - today.getTime()) / 86400000,
            );
            if (days >= 0 && days <= 14) porVencer += 1;
          }
        }
      }
      if (!canEcon) continue;
      const cot = activityReferenceCosto(a, lookup);
      if (cot === null) continue;
      cotSum += cot;
      const plan = parseHours(a.duracionEstimadaHoras);
      const reg = a.horasRegistradas ?? 0;
      if (plan > 0 && cot > 0) {
        dispApprox += cot - (reg / plan) * cot;
      }
    }

    const pendientes = acts.filter((a) =>
      ['PENDIENTE', 'EN_PROGRESO'].includes(a.estado),
    ).length;

    return {
      total: acts.length,
      pendientes,
      porVencer,
      atrasadas,
      activasCount: acts.filter(
        (a) => a.estado !== 'COMPLETADA' && a.estado !== 'DADA_BAJA',
      ).length,
      hReg: Math.round(hReg * 10) / 10,
      hPlan: Math.round(hPlan * 10) / 10,
      cotSum: Math.round(cotSum * 100) / 100,
      dispApprox: Math.max(0, Math.round(dispApprox * 100) / 100),
    };
  }

  private statusDistribution(acts: ActivityRow[]) {
    const m = new Map<string, number>();
    for (const a of acts) {
      m.set(a.estado, (m.get(a.estado) ?? 0) + 1);
    }
    return [...m.entries()]
      .map(([estado, count]) => ({ estado, count }))
      .sort((a, b) => b.count - a.count);
  }

  private hoursCompare(acts: ActivityRow[]) {
    let plan = 0;
    let reg = 0;
    for (const a of acts) {
      plan += parseHours(a.duracionEstimadaHoras);
      reg += a.horasRegistradas ?? 0;
    }
    return {
      plan: Math.round(plan * 10) / 10,
      reg: Math.round(reg * 10) / 10,
    };
  }

  private monthlyTrend(
    acts: ActivityRow[],
    basis: 'updated' | 'created' | 'due',
    canEcon: boolean,
  ) {
    const bucket = new Map<
      string,
      { count: number; cost: number; hReg: number }
    >();
    for (const a of acts) {
      const ms = activityRefMs(a, basis);
      if (ms === null) continue;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const cot = canEcon ? activityReferenceCosto(a, acts) ?? 0 : 0;
      const hr = a.horasRegistradas ?? 0;
      const cur = bucket.get(key);
      if (cur) {
        cur.count += 1;
        cur.cost += cot;
        cur.hReg += hr;
      } else {
        bucket.set(key, { count: 1, cost: cot, hReg: hr });
      }
    }
    return [...bucket.keys()]
      .sort()
      .map((key) => {
        const row = bucket.get(key)!;
        return {
          key,
          actividades: row.count,
          horasReg: Math.round(row.hReg * 10) / 10,
          costo: Math.round(row.cost * 100) / 100,
        };
      });
  }
}
