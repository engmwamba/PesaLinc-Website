// Intentionally seeds only the accounting chart. No member balances or payment history are fabricated.
import { PrismaClient, LedgerAccountType } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const accounts = [
    ['PLATFORM_CASH', 'Platform settlement cash', LedgerAccountType.ASSET],
    ['SPONSOR_RESERVE', 'Sponsor funded reward reserve', LedgerAccountType.LIABILITY],
    ['MEMBER_PAYABLE', 'Member approved payable', LedgerAccountType.LIABILITY],
    ['PENDING_REWARDS', 'Pending reward obligations', LedgerAccountType.LIABILITY],
    ['PAYOUTS_TRANSIT', 'Payouts in transit', LedgerAccountType.LIABILITY],
    ['PLATFORM_REVENUE', 'Platform revenue', LedgerAccountType.REVENUE],
    ['FEES_ADJUSTMENTS', 'Fees and adjustments', LedgerAccountType.EXPENSE],
  ] as const;
  for (const [code, name, type] of accounts) await prisma.ledgerAccount.upsert({ where: { code }, update: { name, type }, create: { code, name, type } });
}
main().finally(() => prisma.$disconnect());
