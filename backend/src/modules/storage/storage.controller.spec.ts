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
import { BinaryWalController } from '../../common/storage/binary-wal.controller';

jest.mock('./hsm.service', () => ({
  HsmService: class MockHsmService {},
}));
jest.mock('./mmap-storage.service', () => ({
  MmapStorageService: class MockMmapStorageService {},
}));
jest.mock('./mmap-assets.service', () => ({
  MmapAssetsService: class MockMmapAssetsService {},
}));
jest.mock('./rocksdb.service', () => ({
  RocksDbService: class MockRocksDbService {},
}));
jest.mock('./workspace-state.service', () => ({
  WorkspaceStateService: class MockWorkspaceStateService {},
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { StorageController } = require('./storage.controller') as typeof import('./storage.controller');

describe('StorageController & BinaryWalController Guards (#7489)', () => {
  it('enforces JwtAuthGuard and RolesGuard at class level on both controllers', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, StorageController)).toEqual(
      expect.arrayContaining([JwtAuthGuard, RolesGuard]),
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, BinaryWalController)).toEqual(
      expect.arrayContaining([JwtAuthGuard, RolesGuard]),
    );
  });

  it('requires ADMIN/SUPER_ADMIN on BinaryWalController and StorageController admin routes', () => {
    const rolesGuard = new RolesGuard(new Reflector());

    const walUserCtx = {
      getHandler: () => BinaryWalController.prototype.flush,
      getClass: () => BinaryWalController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
      }),
    } as unknown as ExecutionContext;
    expect(() => rolesGuard.canActivate(walUserCtx)).toThrow(ForbiddenException);

    const storageRoles: UserRole[] = Reflect.getMetadata(
      ROLES_KEY,
      StorageController.prototype.triggerRocksDbCompaction,
    );
    expect(storageRoles).toEqual(
      expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN]),
    );
  });

  it('prevents users from reading another user workspace drafts', async () => {
    const mockWorkspaceState = { getDraft: jest.fn(), saveDraft: jest.fn(), flushCommittedDrafts: jest.fn() };
    const controller = new StorageController(
      {} as any,
      {} as any,
      {} as any,
      mockWorkspaceState as any,
      {} as any,
    );

    await expect(
      controller.getDraft('victim-user', 'file-1', {
        user: { id: 'attacker-user', role: UserRole.USER },
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockWorkspaceState.getDraft).not.toHaveBeenCalled();
  });
});
