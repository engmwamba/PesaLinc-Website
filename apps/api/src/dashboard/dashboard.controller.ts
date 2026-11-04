import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { SessionGuard, SessionRequest } from '../auth/session.guard';
import { Req } from '@nestjs/common';

@Controller('dashboard')
@UseGuards(SessionGuard)
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  async summary(@Req() req: SessionRequest) {
    const userId = req.user.id;
    const account = await this.prisma.ledgerAccount.findUnique({ where: { code: 'MEMBER_PAYABLE' } });
    const entries = account ? await this.prisma.ledgerEntry.aggregate({ where: { accountId: account.id, userId }, _sum: { creditMinor: true, debitMinor: true } }) : { _sum: { creditMinor: null, debitMinor: null } };
    const credits = entries._sum.creditMinor ?? 0n, debits = entries._sum.debitMinor ?? 0n;
    const available = credits > debits ? credits - debits : 0n;
    const [rewards, pendingRewards, withdrawals, referrals, activeTasks, pendingPayments] = await Promise.all([
      this.prisma.ledgerTransaction.aggregate({ where: { userId, status: 'POSTED', type: { in: ['REWARD_APPROVAL','REFERRAL_REWARD'] } }, _sum: { amountMinor: true } }),
      this.prisma.ledgerTransaction.aggregate({ where: { userId, status: 'PENDING', type: { in: ['REWARD_APPROVAL','REFERRAL_REWARD'] } }, _sum: { amountMinor: true } }),
      this.prisma.ledgerTransaction.aggregate({ where: { userId, status: 'POSTED', type: 'WITHDRAWAL_SETTLEMENT' }, _sum: { amountMinor: true } }),
      this.prisma.referralAttribution.count({ where: { referrerId: userId, status: 'QUALIFIED' } }),
      Promise.resolve(0),
      this.prisma.withdrawalRequest.count({ where: { userId, status: { in: ['REQUESTED','UNDER_REVIEW','APPROVED_FOR_PAYOUT','PROCESSING'] } } }),
    ]);
    const safe = (value: bigint) => value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value.toString();
    return {
      available: { amountMinor: safe(available), currency: 'KES' },
      pending: { amountMinor: safe(pendingRewards._sum.amountMinor ?? 0n), currency: 'KES' },
      lifetimeApproved: { amountMinor: safe(rewards._sum.amountMinor ?? 0n), currency: 'KES' },
      lifetimeWithdrawn: { amountMinor: safe(withdrawals._sum.amountMinor ?? 0n), currency: 'KES' },
      verifiedReferrals: referrals, activeTasks, paymentRequests: pendingPayments, accountStatus: req.user.status,
    };
  }
}
