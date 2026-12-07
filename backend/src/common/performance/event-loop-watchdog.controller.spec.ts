import 'reflect-metadata';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import {
  ROLES_KEY,
  RolesGuard,
  UserRole,
} from '../guards/roles.guard';
import { EventLoopWatchdogController } from './event-loop-watchdog.controller';

describe('EventLoopWatchdogController Guards (#7490)', () => {
  it('enforces JwtAuthGuard, RolesGuard, and ADMIN/SUPER_ADMIN roles at controller level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, EventLoopWatchdogController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, EventLoopWatchdogController);
    expect(roles).toEqual(expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]));
    expect(roles).not.toContain(UserRole.USER);

    const rolesGuard = new RolesGuard(new Reflector());
    for (const method of ['getStatus', 'getMetrics', 'runBenchmark'] as const) {
      const userCtx = {
        getHandler: () => EventLoopWatchdogController.prototype[method],
        getClass: () => EventLoopWatchdogController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => EventLoopWatchdogController.prototype[method],
        getClass: () => EventLoopWatchdogController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;
      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
