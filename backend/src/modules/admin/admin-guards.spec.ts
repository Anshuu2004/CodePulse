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

jest.mock('./admin.service', () => ({
  AdminService: class MockAdminService {},
}));
jest.mock('./audit-log.service', () => ({
  AuditLogService: class MockAuditLogService {},
}));
jest.mock('../security/threat-detector.service', () => ({
  ThreatDetectorService: class MockThreatDetectorService {},
}));
jest.mock('../storage/hsm.service', () => ({
  HsmService: class MockHsmService {},
}));
jest.mock('../analytics/clickhouse.service', () => ({
  ClickHouseService: class MockClickHouseService {},
}));
jest.mock('../security/acme-cert.service', () => ({
  AcmeCertService: class MockAcmeCertService {},
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { AdminController } = require('./admin.controller') as typeof import('./admin.controller');

describe('AdminController Auth & RBAC Guards (#7466)', () => {
  it('enforces JwtAuthGuard, RolesGuard, and ADMIN/SUPER_ADMIN roles at controller level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, AdminController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, AdminController);
    expect(roles).toEqual(expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]));
    expect(roles).not.toContain(UserRole.USER);

    const rolesGuard = new RolesGuard(new Reflector());
    for (const method of ['getAuditLogs', 'deleteUser', 'toggleMaintenance', 'updateConfig'] as const) {
      const userCtx = {
        getHandler: () => AdminController.prototype[method],
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => AdminController.prototype[method],
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;
      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
