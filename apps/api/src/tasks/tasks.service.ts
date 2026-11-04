import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SubmissionStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const now = new Date();
    return this.prisma.task.findMany({ where: { status:'PUBLISHED', rewardMinor:{gt:0}, campaign:{verifiedAt:{not:null},currency:'KES',fundedMinor:{gt:0}}, AND:[{ OR:[{startsAt:null},{startsAt:{lte:now}}] },{ OR:[{endsAt:null},{endsAt:{gt:now}}] }] }, select:{id:true,title:true,description:true,kind:true,rewardMinor:true,currency:true,maxCompletions:true,completionCount:true,endsAt:true,campaign:{select:{name:true}}}, orderBy:{createdAt:'desc'} });
  }

  async start(userId: string, taskId: string) {
    const user = await this.prisma.user.findUnique({ where:{id:userId}, select:{status:true} });
    if (!user || user.status !== 'ACTIVE') throw new BadRequestException('Verify your account before starting tasks.');
    const task = await this.prisma.task.findUnique({ where:{id:taskId},include:{campaign:true} });
    const now = new Date();
    if (!task || task.status !== 'PUBLISHED' || task.rewardMinor<=0 || !task.campaign.verifiedAt || task.campaign.currency!=='KES' || task.campaign.fundedMinor<BigInt(task.rewardMinor) || (task.startsAt && task.startsAt > now) || (task.endsAt && task.endsAt <= now) || task.completionCount >= task.maxCompletions) throw new NotFoundException('This task is not available.');
    try { return await this.prisma.taskSubmission.create({ data:{ taskId,userId,status:'STARTED' }, select:{id:true,taskId:true,status:true,createdAt:true} }); }
    catch(error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002') throw new ConflictException('You have already started or submitted this task.'); throw error; }
  }

  async submit(userId: string, submissionId: string, evidence: Record<string, unknown>) {
    const submission = await this.prisma.taskSubmission.findFirst({ where:{id:submissionId,userId}, include:{task:true} });
    if (!submission) throw new NotFoundException('Task submission not found.');
    if (submission.status !== 'STARTED') throw new ConflictException('This task submission has already been sent for review.');
    if (!Object.keys(evidence).length || JSON.stringify(evidence).length > 20_000) throw new BadRequestException('Evidence must be present and under 20 KB.');
    if (submission.task.endsAt && submission.task.endsAt <= new Date()) throw new BadRequestException('The task has expired.');
    return this.prisma.taskSubmission.update({ where:{id:submission.id}, data:{ evidence:evidence as Prisma.InputJsonValue,status:'SUBMITTED',submittedAt:new Date() }, select:{id:true,status:true,submittedAt:true} });
  }

  async review(reviewerId: string, submissionId: string, decision: 'APPROVED'|'REJECTED', note?: string) {
    try {
      return await this.prisma.$transaction(async tx => {
        const submission = await tx.taskSubmission.findUnique({ where:{id:submissionId}, include:{task:{include:{campaign:true}}} });
        if (!submission) throw new NotFoundException('Task submission not found.');
        if (!(['SUBMITTED','UNDER_REVIEW'] as SubmissionStatus[]).includes(submission.status)) throw new ConflictException('Only a pending task submission can be reviewed.');
        const now = new Date();
        if (decision === 'REJECTED') {
          const updated = await tx.taskSubmission.update({ where:{id:submission.id},data:{status:'REJECTED',reviewedAt:now,reviewerId,reviewNote:note?.trim()??null} });
          await tx.auditEvent.create({data:{actorUserId:reviewerId,subjectUserId:submission.userId,action:'TASK_SUBMISSION_REJECTED',resourceType:'TaskSubmission',resourceId:submission.id,metadata:{note:note?.trim()??null}}});
          return { id:updated.id,status:updated.status };
        }
        const task=submission.task, campaign=task.campaign;
        if (task.status!=='PUBLISHED' || (task.endsAt && task.endsAt<=now) || task.completionCount>=task.maxCompletions) throw new ConflictException('Task is expired, paused, or at its completion limit.');
        if (task.rewardMinor<=0 || !campaign.verifiedAt || campaign.currency!=='KES' || campaign.fundedMinor < BigInt(task.rewardMinor)) throw new BadRequestException('Sponsor funding is not verified or is insufficient.');
        const [sponsorReserve,memberPayable] = await Promise.all([
          tx.ledgerAccount.findUnique({where:{code:'SPONSOR_RESERVE'}}),tx.ledgerAccount.findUnique({where:{code:'MEMBER_PAYABLE'}}),
        ]);
        if (!sponsorReserve||!memberPayable||sponsorReserve.currency!=='KES'||memberPayable.currency!=='KES') throw new BadRequestException('Reward ledger accounts are not configured.');
        const amount=BigInt(task.rewardMinor);
        const reserve=await tx.ledgerEntry.aggregate({where:{accountId:sponsorReserve.id},_sum:{creditMinor:true,debitMinor:true}});
        if ((reserve._sum.creditMinor??0n)-(reserve._sum.debitMinor??0n)<amount) throw new BadRequestException('Verified sponsor settlement is not available in the reward reserve.');
        await tx.ledgerTransaction.create({data:{idempotencyKey:`task-submission:${submission.id}`,type:'REWARD_APPROVAL',status:'POSTED',userId:submission.userId,amountMinor:amount,currency:'KES',source:'VERIFIED_TASK_REVIEW',relatedId:task.id,postedAt:now,entries:{create:[
          {accountId:sponsorReserve.id,userId:submission.userId,debitMinor:amount,creditMinor:0n},
          {accountId:memberPayable.id,userId:submission.userId,debitMinor:0n,creditMinor:amount},
        ]}}});
        const updated=await tx.taskSubmission.update({where:{id:submission.id},data:{status:'APPROVED',reviewedAt:now,reviewerId,reviewNote:note?.trim()??null}});
        const taskSlot=await tx.task.updateMany({where:{id:task.id,status:'PUBLISHED',completionCount:{lt:task.maxCompletions}},data:{completionCount:{increment:1}}});
        const funding=await tx.campaign.updateMany({where:{id:campaign.id,verifiedAt:{not:null},currency:'KES',fundedMinor:{gte:amount}},data:{fundedMinor:{decrement:amount}}});
        if(taskSlot.count!==1||funding.count!==1) throw new ConflictException('Task capacity or sponsor funding changed. Review again after reconciliation.');
        await tx.auditEvent.create({data:{actorUserId:reviewerId,subjectUserId:submission.userId,action:'TASK_SUBMISSION_APPROVED',resourceType:'TaskSubmission',resourceId:submission.id,metadata:{taskId:task.id,amountMinor:task.rewardMinor}}});
        return {id:updated.id,status:updated.status,reward:{amountMinor:task.rewardMinor,currency:'KES'}};
      },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    } catch(error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002') throw new ConflictException('This submission has already generated a reward.');
      throw error;
    }
  }
}
