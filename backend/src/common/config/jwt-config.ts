import { ConfigService } from '@nestjs/config';

const DEV_FALLBACK = 'dev-secret-change-me';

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

export function jwtExpiresIn(
  config: ConfigService,
): `${number}h` | `${number}d` | `${number}s` {
  const isProd = process.env.NODE_ENV === 'production';
  const raw = isProd
    ? config.get<string>('JWT_EXPIRES_IN', '1h')
    : config.get<string>('JWT_EXPIRES_IN', '7d');
  return raw as `${number}h`;
}
