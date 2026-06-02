import { ConfigService } from '@nestjs/config';

const DEV_FALLBACK = 'dev-secret-change-me';
const DURATION_RE = /^(\d+)([smhd])$/;

export type JwtDuration = `${number}s` | `${number}m` | `${number}h` | `${number}d`;

export function resolveJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  const isProd = process.env.NODE_ENV === 'production';
  const weak =
    !secret ||
    secret === DEV_FALLBACK ||
    secret.length < 32;
  if (isProd && weak) {
    throw new Error(
      'JWT_SECRET must be set and at least 32 characters when NODE_ENV=production',
    );
  }
  return secret ?? DEV_FALLBACK;
}

export function jwtExpiresIn(config: ConfigService): JwtDuration {
  return config.get<JwtDuration>('JWT_EXPIRES_IN', '15m');
}

export function durationToSeconds(value: JwtDuration): number {
  const match = value.match(DURATION_RE);
  if (!match) {
    throw new Error(`Unsupported JWT duration: ${value}`);
  }

  const amount = Number(match[1]);
  const unit = match[2];
  const multiplier =
    unit === 's'
      ? 1
      : unit === 'm'
        ? 60
        : unit === 'h'
          ? 60 * 60
          : 60 * 60 * 24;
  return amount * multiplier;
}
