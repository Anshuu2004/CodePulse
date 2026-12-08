import 'reflect-metadata';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ROLES_KEY,
  RolesGuard,
  UserRole,
} from '../../common/guards/roles.guard';
import { LeaderElectionController } from './leader-election.controller';
import { TournamentController } from './tournament.controller';

describe('TournamentController & LeaderElectionController Guards (#7491)', () => {
  it('applies JwtAuthGuard and RolesGuard to both controllers', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, LeaderElectionController)).toEqual(
      expect.arrayContaining([JwtAuthGuard, RolesGuard]),
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, TournamentController)).toEqual(
      expect.arrayContaining([JwtAuthGuard, RolesGuard]),
    );
  });

  it('blocks unprivileged USER role from election and tournament mutation routes', () => {
    const rolesGuard = new RolesGuard(new Reflector());

    for (const method of ['triggerElection', 'stepDown', 'registerPeer'] as const) {
      const handler = LeaderElectionController.prototype[method];
      const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, handler);
      expect(roles).toEqual(expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]));
      expect(roles).not.toContain(UserRole.USER);

      const userCtx = {
        getHandler: () => handler,
        getClass: () => LeaderElectionController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);
    }

    for (const method of ['createTournament', 'advanceMatch', 'reportMatchResult'] as const) {
      const handler = TournamentController.prototype[method];
      const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, handler);
      expect(roles).not.toContain(UserRole.USER);

      const userCtx = {
        getHandler: () => handler,
        getClass: () => TournamentController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => handler,
        getClass: () => TournamentController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;
      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
