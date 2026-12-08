import 'reflect-metadata';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import {
  ROLES_KEY,
  RolesGuard,
  UserRole,
} from '../../../common/guards/roles.guard';
import { SelfHealingController } from './self-healing.controller';

describe('SelfHealingController Prefix & Guards (#7469)', () => {
  it('removes duplicate api/v1 prefix and applies JwtAuthGuard + RolesGuard', () => {
    const pathPrefix = Reflect.getMetadata(PATH_METADATA, SelfHealingController);
    expect(pathPrefix).toBe('sre/self-healing');

    const guards = Reflect.getMetadata(GUARDS_METADATA, SelfHealingController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, SelfHealingController);
    expect(roles).toEqual(expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]));
    expect(roles).not.toContain(UserRole.USER);

    const rolesGuard = new RolesGuard(new Reflector());
    for (const method of ['evaluateJobAdmission', 'triggerCanaryChaos', 'simulateLoad'] as const) {
      const userCtx = {
        getHandler: () => SelfHealingController.prototype[method],
        getClass: () => SelfHealingController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => SelfHealingController.prototype[method],
        getClass: () => SelfHealingController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;
      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
