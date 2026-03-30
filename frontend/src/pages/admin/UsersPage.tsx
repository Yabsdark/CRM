import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, type PublicUser } from '../../lib/api';
import { roleDisplayName, type UserRole } from '../../lib/roles';
import { RoleBadge } from '../../components/StatusBadge';

/** Roles operativos asignables (el acceso global no se asigna desde aquí). */
const assignableRoles: UserRole[] = ['RESPONSABLE', 'SUPERVISOR', 'DIRECCION'];

export function UsersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canRoles = user?.rol === 'SUPERADMIN';
  const canTarifa =
    user?.rol === 'SUPERADMIN' || user?.rol === 'DIRECCION';

  const { data = [] } = useQuery({
    queryKey: ['users', user?.id],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: canTarifa || canRoles,
  });

  const patch = useMutation({
    mutationFn: ({ id, rol }: { id: string; rol: UserRole }) =>
      apiFetch(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ rol }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const patchTarifa = useMutation({
    mutationFn: ({ id, tarifa }: { id: string; tarifa: number | null }) =>
      apiFetch(`/users/${id}/tarifa`, {
        method: 'PATCH',
        body: JSON.stringify({ tarifaHonorariosHora: tarifa }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  if (!canTarifa && !canRoles) {
    return (
      <p className="muted">No tienes permiso para ver esta sección.</p>
    );
  }

  return (
    <div className="page">
      <h1>{canRoles ? 'Usuarios y roles' : 'Tarifas por hora (honorarios)'}</h1>
      <p className="muted">
        {canRoles
          ? 'Asigna responsables, supervisores o dirección operativa. La cuenta de administración global no se muestra ni se transfiere desde esta pantalla.'
          : 'Define la tarifa de cotización por hora para responsables y supervisores. Solo Dirección y administración global ven y editan estos importes.'}
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol actual</th>
              {canTarifa && <th>Tarifa/h (MXN)</th>}
              {canRoles && <th>Cambiar rol</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.nombre} {u.apellido}
                  <br />
                  <span className="muted small">{u.emailLogin}</span>
                </td>
                <td>
                  <RoleBadge rol={u.rol} />
                </td>
                {canTarifa && (
                  <td>
                    {u.rol === 'RESPONSABLE' || u.rol === 'SUPERVISOR' ? (
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        className="input-inline input-sm"
                        defaultValue={
                          u.tarifaHonorariosHora != null
                            ? Number(u.tarifaHonorariosHora)
                            : ''
                        }
                        key={`${u.id}-${u.tarifaHonorariosHora ?? 'x'}`}
                        onBlur={(e) => {
                          const raw = e.target.value.trim();
                          const v =
                            raw === '' ? null : Number(e.target.value);
                          if (v !== null && (Number.isNaN(v) || v < 0)) {
                            return;
                          }
                          const prev =
                            u.tarifaHonorariosHora != null
                              ? parseFloat(u.tarifaHonorariosHora)
                              : null;
                          if (v === prev) {
                            return;
                          }
                          const bothNull = v === null && prev === null;
                          if (bothNull) {
                            return;
                          }
                          patchTarifa.mutate({ id: u.id, tarifa: v });
                        }}
                        aria-label={`Tarifa por hora ${u.nombre}`}
                      />
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                )}
                {canRoles && (
                  <td>
                    {u.rol === 'SUPERADMIN' ? (
                      <select
                        className="select-sm"
                        defaultValue=""
                        onChange={(e) => {
                          const val = e.target.value as UserRole;
                          if (val) {
                            patch.mutate({ id: u.id, rol: val });
                          }
                          e.target.selectedIndex = 0;
                        }}
                      >
                        <option value="" disabled>
                          Delegar a…
                        </option>
                        {assignableRoles.map((r) => (
                          <option key={r} value={r}>
                            {roleDisplayName(r)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        className="select-sm"
                        value={u.rol}
                        onChange={(e) =>
                          patch.mutate({
                            id: u.id,
                            rol: e.target.value as UserRole,
                          })
                        }
                      >
                        {assignableRoles.map((r) => (
                          <option key={r} value={r}>
                            {roleDisplayName(r)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
