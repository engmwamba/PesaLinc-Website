import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { RegisterDto } from './auth.dto';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const normalizePhone = (value: string) => value.startsWith('+') ? value : `+254${value.slice(1)}`;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: RegisterDto) {
    if (process.env.NODE_ENV === 'production') throw new BadRequestException('Registration is disabled until verification delivery and published policy documents are configured.');
    if (!input.acceptTerms) throw new BadRequestException('Accept the terms to create an account.');
    const email = input.email.trim().toLowerCase();
    const phoneE164 = normalizePhone(input.phone);
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const referral = input.referralCode ? await this.prisma.referralCode.findUnique({ where: { code: input.referralCode.trim().toUpperCase() } }) : null;
    if (input.referralCode && !referral) throw new BadRequestException('Referral code is invalid.');
    const otpEmail = String(randomInt(100000, 1000000));
    const otpPhone = String(randomInt(100000, 1000000));
    const userId = await this.prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: { email, phoneE164, fullName: input.fullName.trim(), passwordHash, termsAcceptedAt: new Date(), profile: { create: {} }, roles: { create: { role: 'MEMBER' } }, referralCode: { create: { code: randomBytes(6).toString('hex').toUpperCase() } } } });
      await tx.verificationChallenge.createMany({ data: [
        { userId: user.id, channel: 'EMAIL', destinationHash: hash(email), tokenHash: await argon2.hash(otpEmail), expiresAt: new Date(Date.now() + 15 * 60_000) },
        { userId: user.id, channel: 'PHONE', destinationHash: hash(phoneE164), tokenHash: await argon2.hash(otpPhone), expiresAt: new Date(Date.now() + 15 * 60_000) },
      ] });
      if (referral) await tx.referralAttribution.create({ data: { referrerId: referral.userId, refereeId: user.id, code: referral.code } });
      await tx.auditEvent.create({ data: { subjectUserId: user.id, action: 'ACCOUNT_REGISTERED', resourceType: 'User', resourceId: user.id } });
      return user.id;
    }).catch(error => { if (error?.code === 'P2002') throw new ConflictException('An account with that email or phone already exists.'); throw error; });
    // Codes are returned only in local development. Production delivery requires a configured provider.
    const rawToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
    await this.prisma.session.create({ data: { userId, tokenHash: hash(rawToken), expiresAt } });
    return { id: userId, status: 'PENDING_VERIFICATION', rawToken, expiresAt, verification: process.env.NODE_ENV === 'production' ? 'Verification delivery is not configured.' : { emailCode: otpEmail, phoneCode: otpPhone, sandboxOnly: true } };
  }

  async verify(userId: string, channel: 'EMAIL'|'PHONE', code: string) {
    const challenge = await this.prisma.verificationChallenge.findFirst({ where: { userId, channel, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
    const validCode = challenge && challenge.attempts < 5 ? await argon2.verify(challenge.tokenHash, code).catch(() => false) : false;
    if (!challenge || !validCode) {
      if (challenge) await this.prisma.verificationChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException('Verification code is invalid or expired.');
    }
    await this.prisma.$transaction(async tx => {
      await tx.verificationChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
      await tx.user.update({ where: { id: userId }, data: channel === 'EMAIL' ? { emailVerifiedAt: new Date() } : { phoneVerifiedAt: new Date() } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.emailVerifiedAt && user.phoneVerifiedAt) await tx.user.update({ where: { id: userId }, data: { status: 'ACTIVE' } });
      await tx.auditEvent.create({ data: { subjectUserId: userId, action: `${channel}_VERIFIED`, resourceType: 'User', resourceId: userId } });
    });
    return { verified: true };
  }

  async login(emailInput: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: emailInput.trim().toLowerCase() } });
    if (!user || !await argon2.verify(user.passwordHash, password)) throw new UnauthorizedException('Email or password is incorrect.');
    if (['SUSPENDED','CLOSED'].includes(user.status)) throw new UnauthorizedException('This account cannot sign in.');
    const rawToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
    await this.prisma.session.create({ data: { userId: user.id, tokenHash: hash(rawToken), expiresAt } });
    await this.prisma.auditEvent.create({ data: { actorUserId: user.id, action: 'LOGIN', resourceType: 'Session' } });
    return { rawToken, expiresAt, user: { id: user.id, fullName: user.fullName, status: user.status } };
  }

  async authenticate(rawToken: string) {
    const session = await this.prisma.session.findUnique({ where: { tokenHash: hash(rawToken) }, include: { user: { include: { roles: true } } } });
    if (!session || session.revokedAt || session.expiresAt <= new Date() || ['SUSPENDED','CLOSED'].includes(session.user.status)) throw new UnauthorizedException();
    return session.user;
  }
  async logout(rawToken: string) { await this.prisma.session.updateMany({ where: { tokenHash: hash(rawToken), revokedAt: null }, data: { revokedAt: new Date() } }); }
}
