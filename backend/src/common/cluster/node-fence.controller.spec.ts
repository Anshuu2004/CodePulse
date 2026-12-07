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
import { NodeFenceController } from './node-fence.controller';

describe('NodeFenceController Guards & RBAC (#7470)', () => {
  it('enforces JwtAuthGuard, RolesGuard, and ADMIN/SUPER_ADMIN roles at controller level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, NodeFenceController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, NodeFenceController);
    expect(roles).toEqual(expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]));
    expect(roles).not.toContain(UserRole.USER);

    const rolesGuard = new RolesGuard(new Reflector());
    for (const method of ['getStatus', 'simulatePartition', 'healPartition', 'forceFence'] as const) {
      const userCtx = {
        getHandler: () => NodeFenceController.prototype[method],
        getClass: () => NodeFenceController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => NodeFenceController.prototype[method],
        getClass: () => NodeFenceController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;
      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
