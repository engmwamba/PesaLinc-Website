import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { SessionGuard, SessionRequest } from '../auth/session.guard';
import { RequiredRoles, RolesGuard } from '../auth/roles.guard';
import { ReviewTaskDto, SubmitTaskDto } from './task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}
  @Get() list() { return this.tasks.list(); }
  @UseGuards(SessionGuard) @Post(':taskId/start') start(@Req() req:SessionRequest,@Param('taskId') taskId:string) { return this.tasks.start(req.user.id,taskId); }
  @UseGuards(SessionGuard) @Post('submissions/:submissionId/submit') submit(@Req() req:SessionRequest,@Param('submissionId') id:string,@Body() body:SubmitTaskDto) { return this.tasks.submit(req.user.id,id,body.evidence); }
  @UseGuards(SessionGuard,RolesGuard) @RequiredRoles('TASK_REVIEWER','ADMIN','SUPER_ADMIN') @Post('submissions/:submissionId/review') review(@Req() req:SessionRequest,@Param('submissionId') id:string,@Body() body:ReviewTaskDto) { return this.tasks.review(req.user.id,id,body.decision,body.note); }
}
