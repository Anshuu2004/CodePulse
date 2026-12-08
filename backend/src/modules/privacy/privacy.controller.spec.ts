import 'reflect-metadata';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../../common/guards/roles.guard';

jest.mock('./anonymizer.service', () => ({
  AnonymizerService: class MockAnonymizerService {},
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PrivacyController } = require('./privacy.controller') as typeof import('./privacy.controller');

describe('PrivacyController GDPR Delete Account Auth & Ownership (#7467)', () => {
  it('enforces JwtAuthGuard at the controller level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, PrivacyController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard]));
  });

  it('rejects unauthenticated or non-owner deletion attempts and allows owner or admin', async () => {
    const mockAnonymizer = {
      purgeAndAnonymizeUser: jest.fn().mockResolvedValue({ purged: true }),
    };
    const controller = new PrivacyController(mockAnonymizer as any);

    await expect(controller.deleteAccount('user-1', {})).rejects.toThrow(
      UnauthorizedException,
    );

    await expect(
      controller.deleteAccount('victim-id', {
        user: { id: 'attacker-id', role: UserRole.USER },
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockAnonymizer.purgeAndAnonymizeUser).not.toHaveBeenCalled();

    await controller.deleteAccount('user-1', {
      user: { id: 'user-1', role: UserRole.USER },
    });
    expect(mockAnonymizer.purgeAndAnonymizeUser).toHaveBeenCalledWith('user-1');

    await controller.deleteAccount('user-2', {
      user: { id: 'admin-1', role: UserRole.ADMIN },
    });
    expect(mockAnonymizer.purgeAndAnonymizeUser).toHaveBeenCalledWith('user-2');
  });
});
