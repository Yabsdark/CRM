import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import {
  durationToSeconds,
  jwtExpiresIn,
} from '../../common/config/jwt-config';
import { UserRole } from '../../common/enums/user-role.enum';
import {
  buildLockoutExpiry,
  buildSessionAbsoluteExpiry,
  isExpired,
  isSessionIdle,
  shouldTriggerLockout,
} from './auth-session.policy';
import { RefreshDto } from './dto/refresh.dto';
import { LogoutDto } from './dto/logout.dto';
import { AuthSession } from './entities/auth-session.entity';
import { PasswordSetupToken } from './entities/password-setup-token.entity';
import { User } from './entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordSetupDto } from './dto/password-setup.dto';
import { AdminSecurityService } from '../admin-security/admin-security.service';

export type AuthRequestContext = {
  ip: string | null;
  userAgent: string | null;
};

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  access_expires_at: string;
  session_expires_at: string;
  user: {
    id: string;
    email: string;
    nombre: string;
    apellido: string;
    rol: UserRole;
  };
};

@Injectable()
export class AuthService {
  private readonly accessTokenTtlSeconds: number;

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(AuthSession)
    private readonly sessions: Repository<AuthSession>,
    @InjectRepository(PasswordSetupToken)
    private readonly passwordSetupTokens: Repository<PasswordSetupToken>,
    private readonly jwt: JwtService,
    config: ConfigService,
    private readonly adminSecurity: AdminSecurityService,
  ) {
    this.accessTokenTtlSeconds = durationToSeconds(jwtExpiresIn(config));
  }

  async register(dto: RegisterDto, context?: AuthRequestContext) {
    const exists = await this.users.findOne({
      where: { emailLogin: dto.email.toLowerCase() },
    });
    if (exists) {
      throw new ConflictException('El correo ya está registrado');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const total = await this.users.count();
    // Primer usuario = administración global; el resto son cuentas operativas.
    const rol = total === 0 ? UserRole.SUPERADMIN : UserRole.RESPONSABLE;
    const user = this.users.create({
      emailLogin: dto.email.toLowerCase(),
      passwordHash,
      nombre: dto.nombre,
      apellido: dto.apellido,
      rol,
    });
    await this.users.save(user);
    await this.adminSecurity.recordEvent({
      category: 'auth',
      action: 'auth.register',
      actorUserId: user.id,
      entityType: 'User',
      entityId: user.id,
      severity: 'info',
      metadata: { rol: user.rol },
    });
    const { session, refreshToken } = await this.createSession(user, context);
    return this.buildTokenResponse(user, session, refreshToken);
  }

  async login(dto: LoginDto, context: AuthRequestContext) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.users.findOne({
      where: { emailLogin: email },
    });
    if (!user || !user.activo) {
      await this.recordLoginFailure(user, email, context, 'invalid_credentials');
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (user.lockedUntil && !isExpired(user.lockedUntil)) {
      await this.recordLoginFailure(user, email, context, 'locked');
      throw new UnauthorizedException(
        'Acceso temporalmente bloqueado. Intenta de nuevo en unos minutos.',
      );
    }
    if (user.lockedUntil && isExpired(user.lockedUntil)) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      await this.users.save(user);
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      await this.recordLoginFailure(user, email, context, 'invalid_credentials');
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (user.failedLoginAttempts || user.lockedUntil) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      await this.users.save(user);
    }
    const { session, refreshToken } = await this.createSession(user, context);
    await this.adminSecurity.recordEvent({
      category: 'auth',
      action: 'auth.login.success',
      actorUserId: user.id,
      entityType: 'User',
      entityId: user.id,
      severity: 'info',
      metadata: {
        sessionId: session.id,
        ip: context.ip,
        userAgent: context.userAgent,
      },
    });
    return this.buildTokenResponse(user, session, refreshToken);
  }

  async refresh(dto: RefreshDto, context: AuthRequestContext) {
    const session = await this.findSessionByRefreshToken(dto.refreshToken);
    if (!session?.user?.activo) {
      await this.adminSecurity.recordEvent({
        category: 'auth',
        action: 'auth.refresh.failed',
        severity: 'warning',
        metadata: {
          reason: 'session_not_found',
          ip: context.ip,
          userAgent: context.userAgent,
        },
      });
      throw new UnauthorizedException('Sesión expirada. Inicia sesión de nuevo.');
    }
    this.assertSessionIsUsable(session);
    const nextRefreshToken = createOpaqueToken();
    const now = new Date();
    session.refreshTokenHash = hashOpaqueToken(nextRefreshToken);
    session.lastActivityAt = now;
    session.lastRefreshAt = now;
    await this.sessions.save(session);
    await this.adminSecurity.recordEvent({
      category: 'auth',
      action: 'auth.refresh',
      actorUserId: session.userId,
      entityType: 'User',
      entityId: session.userId,
      severity: 'info',
      metadata: {
        sessionId: session.id,
        ip: context.ip,
        userAgent: context.userAgent,
      },
    });
    return this.buildTokenResponse(session.user, session, nextRefreshToken, now);
  }

  async setPasswordFromToken(dto: PasswordSetupDto, context?: AuthRequestContext) {
    const record = await this.passwordSetupTokens.findOne({
      where: { tokenHash: hashOpaqueToken(dto.token) },
      relations: ['user'],
    });
    if (!record || record.usedAt || isExpired(record.expiresAt)) {
      throw new UnauthorizedException('Enlace inválido o expirado');
    }
    const user = record.user;
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    user.passwordHash = await bcrypt.hash(dto.password, 10);
    user.activo = true;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    record.usedAt = new Date();
    record.usedIp = context?.ip ?? null;
    record.usedUserAgent = context?.userAgent ?? null;
    await this.users.save(user);
    await this.passwordSetupTokens.save(record);
    await this.revokeAllActiveSessionsForUser(user.id, 'forced', context);
    await this.adminSecurity.recordEvent({
      category: 'auth',
      action: 'auth.password_setup',
      actorUserId: user.id,
      entityType: 'User',
      entityId: user.id,
      severity: 'warning',
      metadata: {
        ip: context?.ip ?? null,
        userAgent: context?.userAgent ?? null,
      },
    });
    return { ok: true };
  }

  async logout(dto: LogoutDto, context: AuthRequestContext) {
    const session = await this.findSessionByRefreshToken(dto.refreshToken);
    if (!session) {
      return { ok: true };
    }
    await this.revokeSession(session, dto.reason ?? 'manual', context);
    return { ok: true };
  }

  async validateUser(userId: string, sessionId: string): Promise<User | null> {
    const session = await this.sessions.findOne({
      where: { id: sessionId, userId },
      relations: ['user'],
    });
    if (!session?.user?.activo) {
      return null;
    }
    try {
      this.assertSessionIsUsable(session);
    } catch {
      return null;
    }
    session.user.authSessionId = session.id;
    return session.user;
  }

  private async createSession(user: User, context?: AuthRequestContext) {
    const now = new Date();
    const refreshToken = createOpaqueToken();
    const session = this.sessions.create({
      userId: user.id,
      refreshTokenHash: hashOpaqueToken(refreshToken),
      sessionStartedAt: now,
      absoluteExpiresAt: buildSessionAbsoluteExpiry(now),
      lastActivityAt: now,
      lastRefreshAt: now,
      revokedAt: null,
      logoutReason: null,
      loginIp: context?.ip ?? null,
      loginUserAgent: context?.userAgent ?? null,
      logoutIp: null,
      logoutUserAgent: null,
    });
    await this.sessions.save(session);
    return { session, refreshToken };
  }

  private async buildTokenResponse(
    user: User,
    session: AuthSession,
    refreshToken: string,
    now = new Date(),
  ): Promise<TokenResponse> {
    const remainingSeconds = Math.max(
      1,
      Math.floor((session.absoluteExpiresAt.getTime() - now.getTime()) / 1000),
    );
    const accessTtlSeconds = Math.min(
      this.accessTokenTtlSeconds,
      remainingSeconds,
    );
    const accessExpiresAt = new Date(
      now.getTime() + accessTtlSeconds * 1000,
    );
    const payload = {
      sub: user.id,
      sid: session.id,
      email: user.emailLogin,
      rol: user.rol,
      typ: 'access',
      jti: randomUUID(),
    };
    return {
      access_token: await this.jwt.signAsync(payload, {
        expiresIn: `${accessTtlSeconds}s`,
      }),
      refresh_token: refreshToken,
      access_expires_at: accessExpiresAt.toISOString(),
      session_expires_at: session.absoluteExpiresAt.toISOString(),
      user: this.serializeUser(user),
    };
  }

  private async findSessionByRefreshToken(refreshToken: string) {
    return this.sessions.findOne({
      where: { refreshTokenHash: hashOpaqueToken(refreshToken) },
      relations: ['user'],
    });
  }

  private async recordLoginFailure(
    user: User | null,
    email: string,
    context: AuthRequestContext,
    reason: 'invalid_credentials' | 'locked',
  ) {
    let failedAttempts = user?.failedLoginAttempts ?? 0;
    let lockedUntil = user?.lockedUntil ?? null;

    if (user && reason !== 'locked') {
      failedAttempts = user.failedLoginAttempts + 1;
      user.failedLoginAttempts = failedAttempts;
      if (shouldTriggerLockout(failedAttempts)) {
        lockedUntil = buildLockoutExpiry();
        user.lockedUntil = lockedUntil;
      }
      await this.users.save(user);
    }

    await this.adminSecurity.recordEvent({
      category: 'auth',
      action: 'auth.login.failed',
      actorUserId: user?.id ?? null,
      entityType: user ? 'User' : null,
      entityId: user?.id ?? null,
      severity: 'warning',
      metadata: {
        email,
        reason,
        failedAttempts,
        lockedUntil: lockedUntil?.toISOString() ?? null,
        ip: context.ip,
        userAgent: context.userAgent,
      },
    });

    if (user && lockedUntil && reason !== 'locked') {
      await this.adminSecurity.recordEvent({
        category: 'auth',
        action: 'auth.lockout.triggered',
        actorUserId: user.id,
        entityType: 'User',
        entityId: user.id,
        severity: 'critical',
        metadata: {
          email,
          failedAttempts,
          lockedUntil: lockedUntil.toISOString(),
          ip: context.ip,
          userAgent: context.userAgent,
        },
      });
    }
  }

  private assertSessionIsUsable(session: AuthSession) {
    const now = new Date();
    if (session.revokedAt) {
      throw new UnauthorizedException('Sesión expirada. Inicia sesión de nuevo.');
    }
    if (isExpired(session.absoluteExpiresAt, now)) {
      void this.revokeSession(session, 'expired');
      throw new UnauthorizedException('Sesión expirada. Inicia sesión de nuevo.');
    }
    if (isSessionIdle(session.lastActivityAt, now)) {
      void this.revokeSession(session, 'idle_timeout');
      throw new UnauthorizedException('Sesión expirada. Inicia sesión de nuevo.');
    }
  }

  private async revokeSession(
    session: AuthSession,
    reason: 'manual' | 'idle_timeout' | 'expired' | 'forced',
    context?: AuthRequestContext,
  ) {
    if (session.revokedAt) {
      return session;
    }
    session.revokedAt = new Date();
    session.logoutReason = reason;
    session.logoutIp = context?.ip ?? null;
    session.logoutUserAgent = context?.userAgent ?? null;
    await this.sessions.save(session);
    await this.adminSecurity.recordEvent({
      category: 'auth',
      action:
        reason === 'idle_timeout'
          ? 'auth.session.idle_timeout'
          : reason === 'expired'
            ? 'auth.session.expired'
            : 'auth.logout',
      actorUserId: session.userId,
      entityType: 'User',
      entityId: session.userId,
      severity: reason === 'manual' ? 'info' : 'warning',
      metadata: {
        sessionId: session.id,
        reason,
        ip: context?.ip ?? null,
        userAgent: context?.userAgent ?? null,
      },
    });
    return session;
  }

  private async revokeAllActiveSessionsForUser(
    userId: string,
    reason: 'forced' | 'expired',
    context?: AuthRequestContext,
  ) {
    const sessions = await this.sessions.find({
      where: { userId, revokedAt: IsNull() },
    });
    for (const session of sessions) {
      await this.revokeSession(session, reason, context);
    }
  }

  private serializeUser(user: User) {
    return {
      id: user.id,
      email: user.emailLogin,
      nombre: user.nombre,
      apellido: user.apellido,
      rol: user.rol,
    };
  }
}

function createOpaqueToken() {
  return randomBytes(48).toString('hex');
}

function hashOpaqueToken(value: string) {
  return createHash('sha256').update(value).digest('hex');
}
