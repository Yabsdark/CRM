import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { Actividad } from '../lib/api';
import type { ActivityQueryLike } from '../pages/actividades/activitiesDashboardSelectors';

export type NotificationSeverity = 'info' | 'warn' | 'critical';

export type UiNotification = {
  id: string;
  title: string;
  body: string;
  severity: NotificationSeverity;
  category:
    | 'vencimiento'
    | 'atraso'
    | 'reasignacion'
    | 'estado'
    | 'carga'
    | 'proyecto'
    | 'sistema';
  createdAt: string;
  activityId?: string;
  proyectoId?: string;
};

type Ctx = {
  notifications: UiNotification[];
  unreadCount: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
  setOperationalSource: (acts: Actividad[], filterCtx: ActivityQueryLike) => void;
};

const NotificationsContext = createContext<Ctx | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const qk = ['notifications', 'mine'] as const;
  const { data: rows = [] } = useQuery({
    queryKey: qk,
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          titulo: string;
          cuerpo: string;
          severidad: NotificationSeverity;
          categoria: UiNotification['category'] | string;
          idActividad?: string | null;
          idProyecto?: string | null;
          createdAt: string;
          readAt: string | null;
        }>
      >('/notifications/mine'),
    staleTime: 20_000,
  });

  const setOperationalSource = useCallback(
    (_acts: Actividad[], _filterCtx: ActivityQueryLike) => {
      // Se mantiene la firma para compatibilidad.
      // La fuente de verdad ahora es persistida en BD (`/notifications/mine`).
    },
    [],
  );

  const markReadMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk }),
  });
  const markAllMut = useMutation({
    mutationFn: () => apiFetch('/notifications/mine/read-all', { method: 'PATCH' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk }),
  });
  const markRead = useCallback((id: string) => markReadMut.mutate(id), [markReadMut]);
  const markAllRead = useCallback(() => markAllMut.mutate(), [markAllMut]);

  const notifications = useMemo(
    () =>
      rows.map((r) => ({
        id: r.id,
        title: r.titulo,
        body: r.cuerpo,
        severity: r.severidad,
        category: (r.categoria as UiNotification['category']) ?? 'sistema',
        createdAt: r.createdAt,
        activityId: r.idActividad ?? undefined,
        proyectoId: r.idProyecto ?? undefined,
      })),
    [rows],
  );
  const unreadCount = useMemo(() => rows.filter((r) => !r.readAt).length, [rows]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      markRead,
      markAllRead,
      setOperationalSource,
    }),
    [notifications, unreadCount, markRead, markAllRead, setOperationalSource],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const c = useContext(NotificationsContext);
  if (!c) {
    throw new Error('useNotifications debe usarse dentro de NotificationsProvider');
  }
  return c;
}
