import type { Actividad } from '../../lib/api';

/** Rama: actividad raíz (sin padre) y sus subactividades directas. */
export type FlowActivityBranch = {
  activity: Actividad;
  children: Actividad[];
};

/** Un bloque del diagrama: un proyecto y sus actividades raíz con hijos. */
export type FlowProjectSection = {
  projectId: string;
  nombre: string;
  empresaLabel?: string;
  roots: FlowActivityBranch[];
};

/**
 * A partir del subconjunto filtrado (`seed`), incluye en el diagrama:
 * - subactividades cuyo padre ya está incluido;
 * - padres hacia arriba si una hija apareció en el filtro.
 *
 * Así el flujo Proyecto → Actividad → Subactividad se ve completo.
 */
export function expandActivitiesForFlowChart(
  seed: Actividad[],
  all: Actividad[],
): Actividad[] {
  const byId = new Map(all.map((a) => [a.id, a]));
  const idSet = new Set(
    seed.filter((a) => a.activo !== false).map((a) => a.id),
  );

  let changed = true;
  while (changed) {
    changed = false;
    for (const a of all) {
      if (a.activo === false || idSet.has(a.id)) continue;
      const pid = a.idActividadPadre;
      if (pid && idSet.has(pid)) {
        idSet.add(a.id);
        changed = true;
      }
    }
  }

  for (const id of [...idSet]) {
    let cur = byId.get(id);
    while (cur?.idActividadPadre) {
      const p = byId.get(cur.idActividadPadre);
      if (!p || p.activo === false) break;
      if (idSet.has(p.id)) break;
      idSet.add(p.id);
      cur = p;
    }
  }

  return all.filter((a) => idSet.has(a.id) && a.activo !== false);
}

function sortByTitulo(a: Actividad, b: Actividad): number {
  return (a.titulo ?? '').localeCompare(b.titulo ?? '', 'es', {
    sensitivity: 'base',
  });
}

/**
 * Agrupa actividades expandidas en proyectos; cada proyecto lista raíces y subactividades.
 */
export function buildFlowProjectSections(expanded: Actividad[]): FlowProjectSection[] {
  const childrenOf = new Map<string, Actividad[]>();
  for (const a of expanded) {
    const pid = a.idActividadPadre;
    if (!pid) continue;
    const arr = childrenOf.get(pid) ?? [];
    arr.push(a);
    childrenOf.set(pid, arr);
  }
  for (const arr of childrenOf.values()) {
    arr.sort(sortByTitulo);
  }

  const rootsByProject = new Map<string, Actividad[]>();
  const orphanRoots: Actividad[] = [];

  for (const a of expanded) {
    if (a.idActividadPadre) continue;
    const pr = a.proyecto?.id;
    if (pr) {
      const arr = rootsByProject.get(pr) ?? [];
      arr.push(a);
      rootsByProject.set(pr, arr);
    } else {
      orphanRoots.push(a);
    }
  }

  const sections: FlowProjectSection[] = [];

  for (const [projectId, roots] of rootsByProject) {
    const first = roots[0];
    sections.push({
      projectId,
      nombre: first?.proyecto?.nombreProyecto ?? 'Proyecto',
      empresaLabel: first?.empresa?.razonSocial,
      roots: [...roots].sort(sortByTitulo).map((activity) => ({
        activity,
        children: childrenOf.get(activity.id) ?? [],
      })),
    });
  }

  if (orphanRoots.length > 0) {
    sections.push({
      projectId: '__sin_proyecto__',
      nombre: 'Sin proyecto vinculado',
      empresaLabel: undefined,
      roots: [...orphanRoots].sort(sortByTitulo).map((activity) => ({
        activity,
        children: childrenOf.get(activity.id) ?? [],
      })),
    });
  }

  sections.sort((a, b) => {
    if (a.projectId === '__sin_proyecto__') return 1;
    if (b.projectId === '__sin_proyecto__') return -1;
    return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
  });

  return sections;
}
