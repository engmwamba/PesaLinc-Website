import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';

export type SessionRequest = Request & { user: any; rawToken?: string };
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<SessionRequest>();
    const pair = (req.headers.cookie ?? '').split(';').map(value=>value.trim()).find(value=>value.startsWith('pesalinc_session='));
    const token = pair?.slice('pesalinc_session='.length);
    if (!token) throw new UnauthorizedException();
    req.rawToken = decodeURIComponent(token);
    req.user = await this.auth.authenticate(req.rawToken);
    return true;
  }
}
