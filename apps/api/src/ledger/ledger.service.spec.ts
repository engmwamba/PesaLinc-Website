import { BadRequestException } from '@nestjs/common';
import { LedgerService } from './ledger.service';

describe('LedgerService', () => {
  it('rejects an unbalanced journal before writing anything', async () => {
    const service = new LedgerService({} as any);
    await expect(service.post({ idempotencyKey:'reward-1', type:'REWARD_APPROVAL', amountMinor:100n, source:'verified-task', lines:[
      { accountCode:'SPONSOR_RESERVE', debitMinor:100n }, { accountCode:'MEMBER_PAYABLE', creditMinor:90n },
    ] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns the original posting for a repeated idempotency key', async () => {
    const existing = { id:'ledger-1', idempotencyKey:'task:sub-1', type:'REWARD_APPROVAL', amountMinor:100n, userId:'user-1', entries:[] };
    const tx = { ledgerTransaction: { findUnique: jest.fn().mockResolvedValue(existing), create: jest.fn() }, ledgerAccount: { findMany: jest.fn() } };
    const prisma = { $transaction: jest.fn(async (fn: any) => fn(tx)) };
    const service = new LedgerService(prisma as any);
    const result = await service.post({ idempotencyKey:'task:sub-1', type:'REWARD_APPROVAL', amountMinor:100n, userId:'user-1', source:'verified-task', lines:[
      { accountCode:'SPONSOR_RESERVE', debitMinor:100n }, { accountCode:'MEMBER_PAYABLE', creditMinor:100n },
    ] });
    expect(result).toBe(existing);
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });
});
