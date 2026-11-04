import { CanActivate, ExecutionContext, Injectable, SetMetadata, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const RequiredRoles = (...roles: string[]) => SetMetadata('requiredRoles', roles);
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>('requiredRoles', [context.getHandler(), context.getClass()]) ?? [];
    if (!required.length) return true;
    const request = context.switchToHttp().getRequest();
    const roles: string[] = request.user?.roles?.map((role: { role: string }) => role.role) ?? [];
    if (!required.some(role => roles.includes(role))) throw new ForbiddenException('You do not have permission to perform this action.');
    return true;
  }
}
