import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  apiFetch,
  clearStoredSession,
  getStoredSession,
  persistStoredSession,
  registerSessionManager,
  requestLogout,
  requestTokenRefresh,
  setLogoutReason,
  type AuthUser,
  type LoginResponse,
  type StoredSession,
  updateStoredLastActivityAt,
} from '../lib/api';
import { queryClient } from '../queryClient';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVITY_WRITE_DEBOUNCE_MS = 1000;

type LogoutReason = 'manual' | 'idle_timeout' | 'expired' | 'forced';

type AuthState = {
  user: AuthUser | null;
  token: string | null;
};

type AuthContextValue = AuthState & {
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    nombre: string,
    apellido: string,
  ) => Promise<void>;
  logout: (reason?: LogoutReason) => void;
  ready: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => getStoredSession());
  const [ready] = useState(true);
  const sessionRef = useRef<StoredSession | null>(session);
  const lastActivityWriteAtRef = useRef(0);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const clearSession = useCallback(
    (
      reason?: LogoutReason,
      options?: { clearQueryCache?: boolean; showReason?: boolean },
    ) => {
      if (options?.clearQueryCache !== false) {
        queryClient.clear();
      }
      setLogoutReason(
        options?.showReason === false || !reason || reason === 'manual'
          ? null
          : reason,
      );
      clearStoredSession();
      setSession(null);
    },
    [],
  );

  const persistSession = useCallback(
    (
      res: LoginResponse,
      options?: { clearQueryCache?: boolean; lastActivityAt?: string },
    ) => {
      const lastActivityAt =
        options?.lastActivityAt ?? new Date().toISOString();
      if (options?.clearQueryCache !== false) {
        queryClient.clear();
      }
      setLogoutReason(null);
      persistStoredSession(res, lastActivityAt);
      setSession({
        accessToken: res.access_token,
        refreshToken: res.refresh_token,
        accessExpiresAt: res.access_expires_at,
        sessionExpiresAt: res.session_expires_at,
        lastActivityAt,
        user: res.user,
      });
    },
    [],
  );

  const performBestEffortLogout = useCallback(
    (refreshToken: string | null | undefined, reason?: LogoutReason) => {
      if (!refreshToken) return;
      void requestLogout(refreshToken, reason).catch(() => undefined);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    const current = getStoredSession();
    if (!current) {
      clearSession(undefined, { showReason: false });
      return false;
    }

    const now = Date.now();
    const sessionExpiresAt = new Date(current.sessionExpiresAt).getTime();
    const idleExpiresAt =
      new Date(current.lastActivityAt).getTime() + IDLE_TIMEOUT_MS;

    if (Number.isNaN(sessionExpiresAt) || now >= sessionExpiresAt) {
      performBestEffortLogout(current.refreshToken, 'expired');
      clearSession('expired');
      return false;
    }

    if (Number.isNaN(idleExpiresAt) || now >= idleExpiresAt) {
      performBestEffortLogout(current.refreshToken, 'idle_timeout');
      clearSession('idle_timeout');
      return false;
    }

    try {
      const res = await requestTokenRefresh(current.refreshToken);
      persistSession(res, {
        clearQueryCache: false,
        lastActivityAt: new Date().toISOString(),
      });
      return true;
    } catch {
      clearSession('expired');
      return false;
    }
  }, [clearSession, performBestEffortLogout, persistSession]);

  useEffect(() => {
    registerSessionManager({ refreshSession });
    return () => registerSessionManager(null);
  }, [refreshSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      persistSession(res);
    },
    [persistSession],
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      nombre: string,
      apellido: string,
    ) => {
      const res = await apiFetch<LoginResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, nombre, apellido }),
      });
      persistSession(res);
    },
    [persistSession],
  );

  const logout = useCallback(
    (reason: LogoutReason = 'manual') => {
      const current = sessionRef.current;
      performBestEffortLogout(current?.refreshToken, reason);
      clearSession(reason);
    },
    [clearSession, performBestEffortLogout],
  );

  useEffect(() => {
    const current = getStoredSession();
    if (!current) return;

    const now = Date.now();
    const absoluteExpiresAt = new Date(current.sessionExpiresAt).getTime();
    const idleExpiresAt =
      new Date(current.lastActivityAt).getTime() + IDLE_TIMEOUT_MS;

    if (Number.isNaN(absoluteExpiresAt) || now >= absoluteExpiresAt) {
      performBestEffortLogout(current.refreshToken, 'expired');
      clearSession('expired');
      return;
    }
    if (Number.isNaN(idleExpiresAt) || now >= idleExpiresAt) {
      performBestEffortLogout(current.refreshToken, 'idle_timeout');
      clearSession('idle_timeout');
    }
  }, [clearSession, performBestEffortLogout]);

  useEffect(() => {
    if (!session) return;

    const now = Date.now();
    const absoluteDelay = Math.max(
      0,
      new Date(session.sessionExpiresAt).getTime() - now,
    );
    const idleDelay = Math.max(
      0,
      new Date(session.lastActivityAt).getTime() + IDLE_TIMEOUT_MS - now,
    );

    const absoluteTimer = window.setTimeout(() => {
      logout('expired');
    }, absoluteDelay);
    const idleTimer = window.setTimeout(() => {
      logout('idle_timeout');
    }, idleDelay);

    return () => {
      window.clearTimeout(absoluteTimer);
      window.clearTimeout(idleTimer);
    };
  }, [logout, session]);

  useEffect(() => {
    if (!session) return;

    const markActivity = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastActivityWriteAtRef.current < ACTIVITY_WRITE_DEBOUNCE_MS) {
        return;
      }
      lastActivityWriteAtRef.current = now;
      const lastActivityAt = new Date(now).toISOString();
      updateStoredLastActivityAt(lastActivityAt);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              lastActivityAt,
            }
          : prev,
      );
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
      'focus',
    ];
    for (const eventName of events) {
      window.addEventListener(eventName, markActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', markActivity);

    return () => {
      for (const eventName of events) {
        window.removeEventListener(eventName, markActivity);
      }
      document.removeEventListener('visibilitychange', markActivity);
    };
  }, [session]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (!event.key) return;
      const keys = new Set([
        'token',
        'user',
        'refreshToken',
        'accessExpiresAt',
        'sessionExpiresAt',
        'lastActivityAt',
      ]);
      if (!keys.has(event.key)) return;
      setSession(getStoredSession());
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.accessToken ?? null,
      login,
      register,
      logout,
      ready,
    }),
    [session, login, register, logout, ready],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
