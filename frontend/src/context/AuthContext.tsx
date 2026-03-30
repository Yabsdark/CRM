import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  apiFetch,
  setToken,
  type AuthUser,
  type LoginResponse,
} from '../lib/api';
import { queryClient } from '../queryClient';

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
  logout: () => void;
  ready: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_USER = 'user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER);
      if (!raw) {
        return null;
      }
      const u = JSON.parse(raw) as AuthUser;
      if (!u.rol) {
        u.rol = 'RESPONSABLE';
      }
      return u;
    } catch {
      return null;
    }
  });
  const [token, setTok] = useState<string | null>(() =>
    localStorage.getItem('token'),
  );
  const [ready] = useState(true);

  const persistSession = useCallback((res: LoginResponse) => {
    queryClient.clear();
    setToken(res.access_token);
    setTok(res.access_token);
    setUser(res.user);
    localStorage.setItem(STORAGE_USER, JSON.stringify(res.user));
  }, []);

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

  const logout = useCallback(() => {
    queryClient.clear();
    setToken(null);
    setTok(null);
    setUser(null);
    localStorage.removeItem(STORAGE_USER);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      login,
      register,
      logout,
      ready,
    }),
    [user, token, login, register, logout, ready],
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
