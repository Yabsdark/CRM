import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { resolveJwtSecret } from '../../../common/config/jwt-config';
import { AuthService } from '../auth.service';

export type JwtPayload = {
  sub: string;
  sid: string;
  email: string;
  rol: string;
  typ: 'access';
  jti: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly auth: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(config),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.typ !== 'access') {
      throw new UnauthorizedException();
    }
    const user = await this.auth.validateUser(payload.sub, payload.sid);
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
