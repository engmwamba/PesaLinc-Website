import { BadRequestException, Injectable, ConflictException } from '@nestjs/common';
import { LedgerTransactionType, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export type PostingLine = { accountCode: string; debitMinor?: bigint; creditMinor?: bigint };
export type PostLedgerInput = {
  idempotencyKey: string; type: LedgerTransactionType; amountMinor: bigint; userId?: string;
  source: string; relatedId?: string; externalReference?: string; metadata?: Prisma.InputJsonValue; lines: PostingLine[];
};

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /** Append-only double-entry posting. A balanced transaction can be posted once per idempotency key. */
  async post(input: PostLedgerInput) {
    if (!input.idempotencyKey || input.idempotencyKey.length > 160) throw new BadRequestException('A valid idempotency key is required.');
    if (input.amountMinor <= 0n || input.lines.length < 2) throw new BadRequestException('A positive amount and at least two ledger lines are required.');
    const debit = input.lines.reduce((sum, line) => sum + (line.debitMinor ?? 0n), 0n);
    const credit = input.lines.reduce((sum, line) => sum + (line.creditMinor ?? 0n), 0n);
    if (debit !== credit || debit !== input.amountMinor) throw new BadRequestException('Ledger entries must balance to the transaction amount.');
    for (const line of input.lines) {
      const d = line.debitMinor ?? 0n, c = line.creditMinor ?? 0n;
      if (d < 0n || c < 0n || (d > 0n && c > 0n) || (d === 0n && c === 0n)) throw new BadRequestException('Each ledger line must contain one positive debit or credit.');
    }
    try {
      return await this.prisma.$transaction(async tx => {
        const existing = await tx.ledgerTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { entries: { include: { account: true } } } });
        if (existing) {
          if (existing.amountMinor !== input.amountMinor || existing.type !== input.type || existing.userId !== (input.userId ?? null)) throw new ConflictException('Idempotency key was already used for a different ledger operation.');
          return existing;
        }
        const accounts = await tx.ledgerAccount.findMany({ where: { code: { in: input.lines.map(x => x.accountCode) } } });
        const byCode = new Map(accounts.map(account => [account.code, account]));
        if (byCode.size !== new Set(input.lines.map(x => x.accountCode)).size) throw new BadRequestException('An accounting account is not configured.');
        if (accounts.some(account => account.currency !== 'KES')) throw new BadRequestException('Ledger currency mismatch.');
        const transaction = await tx.ledgerTransaction.create({ data: {
          idempotencyKey: input.idempotencyKey, type: input.type, status: 'POSTED', amountMinor: input.amountMinor,
          userId: input.userId, source: input.source, relatedId: input.relatedId, externalReference: input.externalReference,
          metadata: input.metadata, postedAt: new Date(),
          entries: { create: input.lines.map(line => ({ accountId: byCode.get(line.accountCode)!.id, userId: input.userId, debitMinor: line.debitMinor ?? 0n, creditMinor: line.creditMinor ?? 0n })) },
        }, include: { entries: { include: { account: true } } } });
        return transaction;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.prisma.ledgerTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { entries: { include: { account: true } } } });
        if (existing) {
          if (existing.amountMinor !== input.amountMinor || existing.type !== input.type || existing.userId !== (input.userId ?? null)) throw new ConflictException('Idempotency key was already used for a different ledger operation.');
          return existing;
        }
        throw new ConflictException('Duplicate ledger posting.');
      }
      throw error;
    }
  }
}
