import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';

function useQueryParam(key: string): string | null {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const v = params.get(key);
  return v;
}

function passwordStrength(pwd: string): 'weak' | 'medium' | 'strong' {
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return 'weak';
  if (score === 2) return 'medium';
  return 'strong';
}

export function PasswordSetupPage() {
  const token = useQueryParam('token');
  const navigate = useNavigate();
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!token) {
    return (
      <div className="auth-shell">
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1>Enlace no válido</h1>
          <p className="muted">
            El enlace para configurar tu contraseña es inválido o ha expirado. Pide
            a tu supervisor que te envíe uno nuevo.
          </p>
        </motion.div>
      </div>
    );
  }

  const strength = passwordStrength(pwd);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (pwd !== pwd2) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (strength === 'weak') {
      setError('La contraseña es demasiado débil. Usa al menos 8 caracteres, mayúsculas y números.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/auth/password-setup', {
        method: 'POST',
        body: JSON.stringify({ token, password: pwd }),
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la contraseña. Intenta de nuevo.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="auth-shell">
      <motion.div
        className="auth-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1>Configurar contraseña</h1>
        <p className="muted">
          Crea tu contraseña para acceder al ERP. Solo tú la conocerás.
        </p>
        <form className="stack-tight" onSubmit={onSubmit}>
          <label>
            Ingresar nueva contraseña
            <input
              type="password"
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <label>
            Confirmar nueva contraseña
            <input
              type="password"
              value={pwd2}
              onChange={(e) => setPwd2(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <div className="password-strength">
            <span
              className={`strength-bar ${strength}`}
              aria-hidden="true"
            />
            <span className="muted small">
              Fuerza:{' '}
              {strength === 'weak'
                ? 'Débil'
                : strength === 'medium'
                  ? 'Media'
                  : 'Fuerte'}
            </span>
          </div>
          {error && (
            <motion.p
              className="error"
              role="alert"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {error}
            </motion.p>
          )}
          <button type="submit" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

