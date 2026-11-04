import { Module, Controller, Get } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LedgerService } from './ledger/ledger.service';
import { PrismaService } from './database/prisma.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { SessionGuard } from './auth/session.guard';
import { DashboardController } from './dashboard/dashboard.controller';
import { RolesGuard } from './auth/roles.guard';
import { TasksController } from './tasks/tasks.controller';
import { TasksService } from './tasks/tasks.service';
import { WithdrawalsService } from './withdrawals/withdrawals.service';
import { WithdrawalsController } from './withdrawals/withdrawals.controller';
import { TransactionsController } from './transactions/transactions.controller';

@Controller('health')
class HealthController {
  @Get() health() { return { status: 'ok', service: 'pesalinc-api', mode: process.env.PAYMENT_MODE ?? 'mock' }; }
}

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env','.env'] })], controllers: [HealthController, AuthController, DashboardController, TasksController, WithdrawalsController, TransactionsController], providers: [PrismaService, LedgerService, AuthService, SessionGuard, RolesGuard, TasksService, WithdrawalsService], exports: [PrismaService, LedgerService, AuthService, TasksService, WithdrawalsService] })
export class AppModule {}
