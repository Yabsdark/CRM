export const ACCESS_TOKEN_TTL = '15m' as const;
export const SESSION_ABSOLUTE_TTL_MS = 8 * 60 * 60 * 1000;
export const SESSION_IDLE_TTL_MS = 30 * 60 * 1000;
export const LOGIN_LOCKOUT_MAX_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_TTL_MS = 15 * 60 * 1000;
export const PASSWORD_SETUP_TOKEN_TTL_MS = 10 * 60 * 1000;

export function addMilliseconds(base: Date, amountMs: number) {
  return new Date(base.getTime() + amountMs);
}

export function buildSessionAbsoluteExpiry(base = new Date()) {
  return addMilliseconds(base, SESSION_ABSOLUTE_TTL_MS);
}

export function buildSessionIdleExpiry(base = new Date()) {
  return addMilliseconds(base, SESSION_IDLE_TTL_MS);
}

export function buildLockoutExpiry(base = new Date()) {
  return addMilliseconds(base, LOGIN_LOCKOUT_TTL_MS);
}

export function buildPasswordSetupExpiry(base = new Date()) {
  return addMilliseconds(base, PASSWORD_SETUP_TOKEN_TTL_MS);
}

export function isExpired(target: Date, now = new Date()) {
  return target.getTime() <= now.getTime();
}

export function isSessionIdle(lastActivityAt: Date, now = new Date()) {
  return now.getTime() - lastActivityAt.getTime() >= SESSION_IDLE_TTL_MS;
}

export function shouldTriggerLockout(failedAttempts: number) {
  return failedAttempts >= LOGIN_LOCKOUT_MAX_ATTEMPTS;
}
