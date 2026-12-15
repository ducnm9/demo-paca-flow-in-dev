import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../auth/current-user.decorator';
import { RegisterDto } from './dto/register.dto';

/** Verified against when the email is unknown, so login time doesn't reveal which emails exist. */
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hash('paca-flow-demo-dummy-password');
  return dummyHash;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthUser> {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing)
      throw new BadRequestException(
        'Could not create the account. Check your details or sign in instead.',
      );

    const passwordHash = await hash(dto.password);
    const user = await this.prisma.user.create({
      data: { email, passwordHash, fullName: dto.fullName },
      select: { id: true, email: true, fullName: true },
    });
    return user;
  }

  async validate(email: string, password: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    // Always run one argon2 verify, whether or not the account exists.
    const ok = await verify(user?.passwordHash ?? (await getDummyHash()), password).catch(
      () => false,
    );
    if (!user || !user.passwordHash || user.status !== 'ACTIVE' || !ok) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return { id: user.id, email: user.email, fullName: user.fullName };
  }

  /** Session token bound to the user's current sessionVersion. */
  async signSession(userId: string): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { sessionVersion: true },
    });
    return this.jwt.signAsync({ sub: userId, v: user.sessionVersion });
  }

  /** Invalidate every session of this user (all devices). */
  async revokeSessions(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    });
  }
}
