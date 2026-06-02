import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthService, type AuthRequestContext } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordSetupDto } from './dto/password-setup.dto';
import { RegistrationGuard } from './guards/registration.guard';
import { RefreshDto } from './dto/refresh.dto';
import { LogoutDto } from './dto/logout.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @UseGuards(RegistrationGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.auth.register(dto, this.getRequestContext(req));
  }

  @Post('login')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.login(dto, this.getRequestContext(req));
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto, @Req() req: Request) {
    return this.auth.refresh(dto, this.getRequestContext(req));
  }

  @Post('password-setup')
  passwordSetup(@Body() dto: PasswordSetupDto, @Req() req: Request) {
    return this.auth.setPasswordFromToken(dto, this.getRequestContext(req));
  }

  @Post('logout')
  logout(@Body() dto: LogoutDto, @Req() req: Request) {
    return this.auth.logout(dto, this.getRequestContext(req));
  }

  private getRequestContext(req: Request): AuthRequestContext {
    const forwarded = req.headers['x-forwarded-for'];
    const firstForwarded =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0]?.trim()
        : Array.isArray(forwarded)
          ? forwarded[0]?.trim()
          : null;

    return {
      ip: firstForwarded || req.ip || null,
      userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
    };
  }
}
