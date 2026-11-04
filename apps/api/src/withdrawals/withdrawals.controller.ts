import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { SessionGuard, SessionRequest } from '../auth/session.guard';
import { RequiredRoles, RolesGuard } from '../auth/roles.guard';
import { RequestWithdrawalDto, ReviewWithdrawalDto } from './withdrawal.dto';
import { WithdrawalsService } from './withdrawals.service';

@Controller('withdrawals') @UseGuards(SessionGuard)
export class WithdrawalsController {
  constructor(private readonly withdrawals:WithdrawalsService){}
  @Post() request(@Req()req:SessionRequest,@Body()body:RequestWithdrawalDto){return this.withdrawals.request(req.user.id,body);}
  @Get() list(@Req()req:SessionRequest,@Query('cursor')cursor?:string){return this.withdrawals.list(req.user.id,cursor);}
  @Post(':id/review') @UseGuards(SessionGuard,RolesGuard) @RequiredRoles('FINANCE_ADMIN','ADMIN','SUPER_ADMIN') review(@Req()req:SessionRequest,@Param('id')id:string,@Body()body:ReviewWithdrawalDto){return this.withdrawals.review(req.user.id,id,body.decision,body.note);}
}
