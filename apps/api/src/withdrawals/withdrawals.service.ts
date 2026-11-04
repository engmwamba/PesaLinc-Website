import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, WithdrawalStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RequestWithdrawalDto } from './withdrawal.dto';

const e164=(value:string)=>value.startsWith('+')?value:`+254${value.slice(1)}`;
@Injectable()
export class WithdrawalsService {
  constructor(private readonly prisma:PrismaService){}

  async request(userId:string,input:RequestWithdrawalDto){
    const phone=e164(input.phone);
    try{return await this.prisma.$transaction(async tx=>{
      const existing=await tx.withdrawalRequest.findUnique({where:{idempotencyKey:input.idempotencyKey}});
      if(existing){if(existing.userId!==userId||existing.amountMinor!==input.amountMinor||existing.destinationPhoneE164!==phone)throw new ConflictException('Idempotency key was used for a different withdrawal.');return existing;}
      const user=await tx.user.findUnique({where:{id:userId},select:{status:true,phoneVerifiedAt:true,phoneE164:true}});
      if(!user||user.status!=='ACTIVE'||!user.phoneVerifiedAt)throw new ForbiddenException('An active, phone-verified account is required to request a payout.');
      if(user.phoneE164!==phone)throw new ForbiddenException('The payout number must match your verified phone until payout-destination verification is available.');
      const [payable,transit]=await Promise.all([tx.ledgerAccount.findUnique({where:{code:'MEMBER_PAYABLE'}}),tx.ledgerAccount.findUnique({where:{code:'PAYOUTS_TRANSIT'}})]);
      if(!payable||!transit||payable.currency!=='KES'||transit.currency!=='KES')throw new BadRequestException('Payout ledger accounts are not configured.');
      const balance=await tx.ledgerEntry.aggregate({where:{accountId:payable.id,userId},_sum:{creditMinor:true,debitMinor:true}});
      const available=(balance._sum.creditMinor??0n)-(balance._sum.debitMinor??0n);
      const amount=BigInt(input.amountMinor);
      if(available<amount)throw new BadRequestException('The requested amount exceeds your withdrawable balance.');
      const request=await tx.withdrawalRequest.create({data:{userId,amountMinor:input.amountMinor,destinationPhoneE164:phone,idempotencyKey:input.idempotencyKey,status:'REQUESTED'}});
      await tx.ledgerTransaction.create({data:{idempotencyKey:`withdrawal-reserve:${input.idempotencyKey}`,type:'WITHDRAWAL_RESERVATION',status:'POSTED',userId,amountMinor:amount,currency:'KES',source:'MEMBER_WITHDRAWAL_REQUEST',relatedId:request.id,postedAt:new Date(),entries:{create:[
        {accountId:payable.id,userId,debitMinor:amount,creditMinor:0n},
        {accountId:transit.id,userId,debitMinor:0n,creditMinor:amount},
      ]}}});
      await tx.auditEvent.create({data:{actorUserId:userId,subjectUserId:userId,action:'WITHDRAWAL_REQUESTED',resourceType:'WithdrawalRequest',resourceId:request.id,metadata:{amountMinor:input.amountMinor}}});
      return request;
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});}
    catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'){const existing=await this.prisma.withdrawalRequest.findUnique({where:{idempotencyKey:input.idempotencyKey}});if(existing&&existing.userId===userId&&existing.amountMinor===input.amountMinor&&existing.destinationPhoneE164===phone)return existing;throw new ConflictException('This withdrawal request conflicts with an existing request.');}throw error;}
  }

  list(userId:string,cursor?:string){return this.prisma.withdrawalRequest.findMany({where:{userId},orderBy:{createdAt:'desc'},take:21,...(cursor?{skip:1,cursor:{id:cursor}}:{})});}

  async review(reviewerId:string,id:string,decision:'APPROVE'|'REJECT',note:string){
    return this.prisma.$transaction(async tx=>{
      const request=await tx.withdrawalRequest.findUnique({where:{id}});
      if(!request)throw new NotFoundException('Withdrawal request not found.');
      if(request.userId===reviewerId)throw new ForbiddenException('A reviewer cannot approve or reject their own withdrawal.');
      if(!(['REQUESTED','UNDER_REVIEW'] as WithdrawalStatus[]).includes(request.status))throw new ConflictException('This withdrawal has already been reviewed.');
      const now=new Date();
      if(decision==='APPROVE'){
        const updated=await tx.withdrawalRequest.updateMany({where:{id,status:{in:['REQUESTED','UNDER_REVIEW']}},data:{status:'APPROVED_FOR_PAYOUT',reviewedBy:reviewerId}});
        if(updated.count!==1)throw new ConflictException('Withdrawal status changed during review.');
        await tx.auditEvent.create({data:{actorUserId:reviewerId,subjectUserId:request.userId,action:'WITHDRAWAL_APPROVED_FOR_PAYOUT',resourceType:'WithdrawalRequest',resourceId:id,metadata:{note:note.trim()}}});
        return {id,status:'APPROVED_FOR_PAYOUT',payoutInitiated:false};
      }
      const [payable,transit]=await Promise.all([tx.ledgerAccount.findUnique({where:{code:'MEMBER_PAYABLE'}}),tx.ledgerAccount.findUnique({where:{code:'PAYOUTS_TRANSIT'}})]);
      if(!payable||!transit)throw new BadRequestException('Payout ledger accounts are not configured.');
      const amount=BigInt(request.amountMinor);
      await tx.ledgerTransaction.create({data:{idempotencyKey:`withdrawal-release:${request.id}`,type:'WITHDRAWAL_RELEASE',status:'POSTED',userId:request.userId,amountMinor:amount,currency:'KES',source:'WITHDRAWAL_REJECTED',relatedId:request.id,postedAt:now,entries:{create:[
        {accountId:transit.id,userId:request.userId,debitMinor:amount,creditMinor:0n},
        {accountId:payable.id,userId:request.userId,debitMinor:0n,creditMinor:amount},
      ]}}});
      const updated=await tx.withdrawalRequest.updateMany({where:{id,status:{in:['REQUESTED','UNDER_REVIEW']}},data:{status:'REJECTED',reviewedBy:reviewerId}});
      if(updated.count!==1)throw new ConflictException('Withdrawal status changed during review.');
      await tx.auditEvent.create({data:{actorUserId:reviewerId,subjectUserId:request.userId,action:'WITHDRAWAL_REJECTED',resourceType:'WithdrawalRequest',resourceId:id,metadata:{note:note.trim()}}});
      return {id,status:'REJECTED',payoutInitiated:false};
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }
}
