import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Company, type Contact } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { isSuperadmin, type UserRole } from '../../lib/roles';

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const rol = user?.rol as UserRole | undefined;
  const puedeGestionAlta = rol === 'DIRECCION' || rol === 'SUPERADMIN';
  const puedeBajaEmpresa = puedeGestionAlta;
  const puedeBorrarEmpresa = isSuperadmin(rol);
  const puedeEditarContactos = puedeGestionAlta;

  const { data: company, isLoading } = useQuery({
    queryKey: ['company', id],
    queryFn: () => apiFetch<Company & { contactos?: Contact[] }>(`/companies/${id}`),
    enabled: !!id,
    staleTime: 60_000,
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => apiFetch<Contact[]>(`/companies/${id}/contacts`),
    enabled: !!id,
    staleTime: 60_000,
  });

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');

  const addContact = useMutation({
    mutationFn: () =>
      apiFetch<Contact>(`/companies/${id}/contacts`, {
        method: 'POST',
        body: JSON.stringify({ nombre, correo: correo || undefined }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
      qc.invalidateQueries({ queryKey: ['company', id] });
      setNombre('');
      setCorreo('');
    },
  });

  const bajaEmpresa = useMutation({
    mutationFn: () =>
      apiFetch(`/companies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estatusCliente: 'INACTIVO' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', id] });
      qc.invalidateQueries({ queryKey: ['companies'] });
    },
  });

  const deleteEmpresa = useMutation({
    mutationFn: () => apiFetch(`/companies/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      navigate('/crm/empresas');
    },
  });

  const removeContact = useMutation({
    mutationFn: ({ contactId, hard }: { contactId: string; hard: boolean }) =>
      apiFetch(
        `/companies/${id}/contacts/${contactId}${hard ? '?hard=1' : ''}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts', id] });
      qc.invalidateQueries({ queryKey: ['company', id] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    addContact.mutate();
  }

  if (!id) {
    return null;
  }

  if (isLoading || !company) {
    return <p className="muted">Cargando empresa…</p>;
  }

  const inactiva = company.estatusCliente === 'INACTIVO';

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/crm/empresas">← Empresas</Link>
      </p>
      <motion.header initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="company-detail-head">
          <div>
            <h1>{company.razonSocial}</h1>
            <p className="muted">
              {company.nombreComercial ?? '—'} · RFC{' '}
              {company.rfcIdentificacionFiscal ?? '—'} · {company.monedaBase} ·
              Pago {company.condicionesPagoDias} días
              {inactiva && (
                <span className="pill warn">Inactiva</span>
              )}
            </p>
          </div>
          {puedeBajaEmpresa && !inactiva && (
            <div className="company-actions">
              <button
                type="button"
                className="btn-warning-outline"
                disabled={bajaEmpresa.isPending}
                onClick={() => {
                  if (
                    confirm(
                      '¿Dar de baja esta empresa? Podrás seguir viendo el historial.',
                    )
                  ) {
                    bajaEmpresa.mutate();
                  }
                }}
              >
                Dar de baja empresa
              </button>
              {puedeBorrarEmpresa && (
                <button
                  type="button"
                  className="btn-danger"
                  disabled={deleteEmpresa.isPending}
                  onClick={() => {
                    if (
                      confirm(
                        '¿Eliminar la empresa del sistema? Se borrarán datos vinculados. Esta acción no se puede deshacer.',
                      )
                    ) {
                      deleteEmpresa.mutate();
                    }
                  }}
                >
                  Eliminar definitivamente
                </button>
              )}
            </div>
          )}
        </div>
      </motion.header>

      <section className="detail-section">
        <h2>Contactos</h2>
        {puedeEditarContactos && (
          <form className="inline-form contact-add-form" onSubmit={onSubmit}>
            <input
              placeholder="Nombre contacto"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
            <input
              type="email"
              placeholder="Correo"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={addContact.isPending}>
              Añadir
            </button>
          </form>
        )}
        {addContact.isError && (
          <p className="error">{(addContact.error as Error).message}</p>
        )}
        <ul className="list tight contact-list">
          {contacts.map((c) => (
            <li key={c.id} className="contact-row">
              <div>
                <strong>{c.nombre}</strong>{' '}
                <span className="muted">{c.correo ?? c.telefono ?? '—'}</span>
              </div>
              {puedeEditarContactos && (
                <div className="contact-row-actions">
                  <button
                    type="button"
                    className="btn-danger-outline sm"
                    disabled={removeContact.isPending}
                    onClick={() => {
                      if (confirm('¿Quitar este contacto?')) {
                        removeContact.mutate({ contactId: c.id, hard: false });
                      }
                    }}
                  >
                    Quitar
                  </button>
                  {puedeBorrarEmpresa && (
                    <button
                      type="button"
                      className="btn-danger sm"
                      disabled={removeContact.isPending}
                      onClick={() => {
                        if (
                          confirm(
                            '¿Eliminar este contacto permanentemente del sistema?',
                          )
                        ) {
                          removeContact.mutate({ contactId: c.id, hard: true });
                        }
                      }}
                    >
                      Borrar
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
