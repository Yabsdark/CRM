import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  apiFetch,
  getToken,
  normalizeActivityLikeDates,
  type ActivitiesQueryResult,
  type ActivitiesSortField,
} from '../lib/api';

export type ActivitiesLivePayload = {
  limit: number;
  offset: number;
  sort: ActivitiesSortField;
  order: 'asc' | 'desc';
  q?: string;
  idEmpresa?: string;
  idProyecto?: string;
  idActividadBaseProyecto?: string;
  estado?: string;
  urgencia?: 'atrasadas' | 'criticas';
  vence14?: boolean;
};

type Transport = 'ws' | 'http';

function normalizeWsResponse(
  raw: unknown,
): ActivitiesQueryResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.ok !== true) return null;
  if (!Array.isArray(o.items) || typeof o.total !== 'number') return null;
  const normalizedItems = normalizeActivityLikeDates(
    o.items,
  ) as ActivitiesQueryResult['items'];
  return {
    items: normalizedItems,
    total: o.total,
    stats: o.stats as ActivitiesQueryResult['stats'],
    syncedAt: typeof o.syncedAt === 'string' ? o.syncedAt : new Date().toISOString(),
  };
}

async function postActivitiesQuery(
  body: ActivitiesLivePayload,
): Promise<ActivitiesQueryResult> {
  return apiFetch<ActivitiesQueryResult>('/activities/query', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/**
 * Consulta actividades por WebSocket (namespace /activities) con reserva HTTP.
 * El objeto `payload` debe ser estable (p. ej. useMemo en el caller).
 */
export function useActivitiesLive(
  enabled: boolean,
  payload: ActivitiesLivePayload,
  refetchToken: number,
) {
  const [items, setItems] = useState<ActivitiesQueryResult['items']>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<ActivitiesQueryResult['stats'] | null>(
    null,
  );
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [transport, setTransport] = useState<Transport>('http');
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const firstLoadRef = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    const socket = io('/activities', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token: getToken() ?? '' },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1200,
    });
    socketRef.current = socket;
    socket.on('connect', () => setTransport('ws'));
    socket.on('disconnect', () => setTransport('http'));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      firstLoadRef.current = true;
    }
  }, [enabled]);

  const runQuery = useCallback(async (body: ActivitiesLivePayload) => {
    const socket = socketRef.current;
    if (socket?.connected) {
      return new Promise<ActivitiesQueryResult>((resolve, reject) => {
        socket
          .timeout(8000)
          .emit('query', body, (err: Error, response?: unknown) => {
            if (err) {
              postActivitiesQuery(body).then(resolve).catch(reject);
              return;
            }
            const parsed = normalizeWsResponse(response);
            if (parsed) {
              resolve(parsed);
              return;
            }
            postActivitiesQuery(body).then(resolve).catch(reject);
          });
      });
    }
    return postActivitiesQuery(body);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const isFirst = firstLoadRef.current;
    if (isFirst) {
      setLoading(true);
    } else {
      setSyncing(true);
    }
    void (async () => {
      try {
        const res = await runQuery(payload);
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
        setStats(res.stats);
        setSyncedAt(res.syncedAt);
        setError(null);
        firstLoadRef.current = false;
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message || 'Error al cargar actividades');
          setItems([]);
          setTotal(0);
          setStats(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setSyncing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, payload, refetchToken, runQuery]);

  const refetch = useCallback(() => {
    if (!enabled) return;
    setSyncing(true);
    void runQuery(payload)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setStats(res.stats);
        setSyncedAt(res.syncedAt);
        setError(null);
      })
      .catch((e) => {
        setError((e as Error).message || 'Error al cargar actividades');
      })
      .finally(() => setSyncing(false));
  }, [enabled, payload, runQuery]);

  return {
    items,
    total,
    stats,
    syncedAt,
    loading,
    syncing,
    transport,
    error,
    refetch,
  };
}
