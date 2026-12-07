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

jest.mock('./mpc-vault.service', () => ({
  MpcVaultService: class MockMpcVaultService {},
}));
jest.mock('./patch-synthesizer.service', () => ({
  PatchSynthesizerService: class MockPatchSynthesizerService {},
}));
jest.mock('./typosquat-scanner.service', () => ({
  TyposquatScannerService: class MockTyposquatScannerService {},
}));
jest.mock('./security-mttr.service', () => ({
  SecurityMttrService: class MockSecurityMttrService {},
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { SecurityController } = require('./security.controller') as {
  SecurityController: {
    prototype: Record<string, Function>;
  };
};

describe('SecurityController Guards & RBAC', () => {
  it('enforces JwtAuthGuard and RolesGuard at the controller class level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, SecurityController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));
  });

  it('requires privileged roles on security scan, MPC vault, and patch handlers', () => {
    const sensitiveMethods = [
      'scanDependencies',
      'scanSinglePackage',
      'initMpcSecret',
      'reconstructMpcSecret',
      'rotateMpcSecret',
      'burnMpcShare',
      'listOrgSecrets',
      'getSecretMetadata',
      'getAuditProofs',
      'recordVulnerabilityAdvisory',
      'correlateAdvisoryWithPr',
      'getRepositoryMttrMetrics',
      'downloadComplianceAuditPdf',
      'scanDependenciesForAdvisories',
      'synthesizeSecurityPatch',
      'createPatchPullRequest',
      'listSynthesizedPatches',
      'getPatchByCve',
    ];

    const rolesGuard = new RolesGuard(new Reflector());

    for (const methodName of sensitiveMethods) {
      const handler = SecurityController.prototype[methodName];
      const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, handler);
      expect(Array.isArray(roles)).toBe(true);
      expect(roles).not.toContain(UserRole.USER);

      const userCtx = {
        getHandler: () => handler,
        getClass: () => SecurityController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
        }),
      } as unknown as ExecutionContext;

      expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);

      const adminCtx = {
        getHandler: () => handler,
        getClass: () => SecurityController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'a1', role: UserRole.ADMIN } }),
        }),
      } as unknown as ExecutionContext;

      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    }
  });
});
