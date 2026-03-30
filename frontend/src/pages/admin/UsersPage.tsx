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
  const { data = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<PublicUser[]>('/users'),
    enabled: user?.rol === 'SUPERADMIN' || user?.rol === 'DIRECCION',
  });

  const patch = useMutation({
    mutationFn: ({ id, rol }: { id: string; rol: UserRole }) =>
      apiFetch(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ rol }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  if (user?.rol !== 'SUPERADMIN') {
    return (
      <p className="muted">
        No tienes permiso para modificar roles de usuario.
      </p>
    );
  }

  return (
    <div className="page">
      <h1>Usuarios y roles</h1>
      <p className="muted">
        Asigna responsables, supervisores o dirección operativa. La cuenta de administración
        global no se muestra ni se transfiere desde esta pantalla.
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol actual</th>
              <th>Cambiar</th>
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
                <td>
                  {u.rol === 'SUPERADMIN' ? (
                    <select
                      className="select-sm"
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value as UserRole;
                        if (v) {
                          patch.mutate({ id: u.id, rol: v });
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
                        patch.mutate({ id: u.id, rol: e.target.value as UserRole })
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
