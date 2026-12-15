import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC_KEY } from './public.decorator';

interface SessionPayload {
  sub?: string;
  /** User.sessionVersion at sign-in time (absent on tokens issued before revocation existed). */
  v?: number;
  /** Present on non-session tokens (e.g. 'oauth_state'); never valid as a session. */
  t?: string;
}

/**
 * Secure-by-default: every route requires a valid session cookie unless marked
 * @Public(). The signed JWT lives in an httpOnly cookie (see AuthService).
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const cookieName = this.config.get<string>('SESSION_COOKIE_NAME') ?? 'paca_session';
    const token: string | undefined = request.cookies?.[cookieName];
    if (!token) throw new UnauthorizedException('Not authenticated');

    let payload: SessionPayload;
    try {
      payload = await this.jwt.verifyAsync<SessionPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (!payload.sub || payload.t) throw new UnauthorizedException('Invalid or expired session');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, status: true, sessionVersion: true },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account not found or disabled');
    }
    if ((payload.v ?? 0) !== user.sessionVersion) {
      throw new UnauthorizedException('Session was revoked');
    }

    (request as Request & { user: unknown }).user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    };
    return true;
  }
}
