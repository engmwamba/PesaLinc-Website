import { Controller, Get, NotFoundException, Param, Query, Req, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SessionGuard, SessionRequest } from '../auth/session.guard';
import { PrismaService } from '../database/prisma.service';
import { TransactionsQueryDto } from './transactions.dto';

@Controller('transactions') @UseGuards(SessionGuard)
export class TransactionsController {
  constructor(private readonly prisma:PrismaService){}
  @Get()
  async list(@Req()req:SessionRequest,@Query()query:TransactionsQueryDto){
    const where:Prisma.LedgerTransactionWhereInput={userId:req.user.id,...(query.type?{type:query.type}:{}),...(query.status?{status:query.status}:{}),...(query.from||query.to?{createdAt:{...(query.from?{gte:new Date(query.from)}:{}),...(query.to?{lte:new Date(query.to)}:{})}}:{}),...(query.search?{OR:[{externalReference:{contains:query.search,mode:'insensitive'}},{relatedId:{contains:query.search,mode:'insensitive'}}]}:{})};
    const rows=await this.prisma.ledgerTransaction.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],take:query.limit+1,...(query.cursor?{skip:1,cursor:{id:query.cursor}}:{})});
    const hasMore=rows.length>query.limit,items=rows.slice(0,query.limit);
    return {items:items.map(row=>this.publicTransaction(row)),nextCursor:hasMore?items[items.length-1]?.id:null};
  }
  @Get(':id')
  async detail(@Req()req:SessionRequest,@Param('id')id:string){
    const row=await this.prisma.ledgerTransaction.findFirst({where:{id,userId:req.user.id},include:{entries:{include:{account:{select:{code:true,name:true}}}}}});
    if(!row)throw new NotFoundException('Transaction not found.');
    return {...this.publicTransaction(row),entries:row.entries.map(entry=>({account:entry.account.code,debitMinor:entry.debitMinor.toString(),creditMinor:entry.creditMinor.toString()}))};
  }
  private publicTransaction(row:{id:string;type:string;status:string;amountMinor:bigint;currency:string;source:string;externalReference:string|null;relatedId:string|null;createdAt:Date;postedAt:Date|null}){
    return {id:row.id,type:row.type,status:row.status,amountMinor:row.amountMinor.toString(),currency:row.currency,source:row.source,externalReference:row.externalReference,relatedId:row.relatedId,createdAt:row.createdAt,postedAt:row.postedAt};
  }
}
