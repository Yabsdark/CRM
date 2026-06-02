import {
  buildLockoutExpiry,
  buildPasswordSetupExpiry,
  buildSessionAbsoluteExpiry,
  isExpired,
  isSessionIdle,
  shouldTriggerLockout,
} from './auth-session.policy';

describe('auth-session policy', () => {
  it('calcula expiración absoluta a 8 horas', () => {
    const base = new Date('2026-05-25T12:00:00.000Z');
    expect(buildSessionAbsoluteExpiry(base).toISOString()).toBe(
      '2026-05-25T20:00:00.000Z',
    );
  });

  it('detecta sesión inactiva a los 30 minutos', () => {
    const lastActivityAt = new Date('2026-05-25T12:00:00.000Z');
    expect(
      isSessionIdle(lastActivityAt, new Date('2026-05-25T12:29:59.000Z')),
    ).toBe(false);
    expect(
      isSessionIdle(lastActivityAt, new Date('2026-05-25T12:30:00.000Z')),
    ).toBe(true);
  });

  it('activa lockout en el quinto intento fallido', () => {
    expect(shouldTriggerLockout(4)).toBe(false);
    expect(shouldTriggerLockout(5)).toBe(true);
  });

  it('construye expiraciones auxiliares y reconoce fechas vencidas', () => {
    const base = new Date('2026-05-25T12:00:00.000Z');
    expect(buildLockoutExpiry(base).toISOString()).toBe(
      '2026-05-25T12:15:00.000Z',
    );
    expect(buildPasswordSetupExpiry(base).toISOString()).toBe(
      '2026-05-25T12:10:00.000Z',
    );
    expect(isExpired(new Date('2026-05-25T12:00:00.000Z'), base)).toBe(true);
  });
});
