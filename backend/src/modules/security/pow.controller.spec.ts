import 'reflect-metadata';
import { createHash } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  type ExecutionContext,
} from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ROLES_KEY,
  RolesGuard,
  UserRole,
} from '../../common/guards/roles.guard';
import { PowController } from './pow.controller';
import { PowService } from './pow.service';
import { AntiCheatBiometricsController } from '../sec/anti-cheat-biometrics.controller';

describe('PowController & AntiCheatBiometricsController Security (#7492)', () => {
  it('applies JwtAuthGuard and RolesGuard to PowController and normalizes AntiCheat route prefix', () => {
    const powGuards = Reflect.getMetadata(GUARDS_METADATA, PowController);
    expect(powGuards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const acGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      AntiCheatBiometricsController,
    );
    expect(acGuards).toEqual(expect.arrayContaining([JwtAuthGuard, RolesGuard]));

    const acPrefix = Reflect.getMetadata(
      PATH_METADATA,
      AntiCheatBiometricsController,
    );
    expect(acPrefix).toBe('anticheat');
  });

  it('restricts PoW status metrics and referee arbitration tickets to privileged roles', () => {
    const rolesGuard = new RolesGuard(new Reflector());
    const statusRoles = Reflect.getMetadata(
      ROLES_KEY,
      PowController.prototype.getStatus,
    );
    expect(statusRoles).toEqual(
      expect.arrayContaining([UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR]),
    );

    const userCtx = {
      getHandler: () => AntiCheatBiometricsController.prototype.listActiveArbitrationTickets,
      getClass: () => AntiCheatBiometricsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'u1', role: UserRole.USER } }),
      }),
    } as unknown as ExecutionContext;
    expect(() => rolesGuard.canActivate(userCtx)).toThrow(ForbiddenException);
  });

  it('verifies PoW challenges server-side via PowController and rejects replays', async () => {
    const powService = new PowService(undefined, {
      hmacSecret: 'test-pow-secret-32-chars-min-len',
      normalDifficulty: 1,
      disableRedis: true,
    });
    const controller = new PowController(powService);

    await expect(controller.verifyChallenge({})).rejects.toThrow(
      BadRequestException,
    );

    const challengeResp = controller.getChallenge();
    let nonce = 0;
    while (true) {
      const digest = createHash('sha256')
        .update(`${challengeResp.challenge}${nonce}`)
        .digest('hex');
      if (digest.startsWith(challengeResp.targetPrefix)) break;
      nonce++;
    }

    const firstResult = await controller.verifyChallenge({
      challenge: challengeResp.challenge,
      nonce: String(nonce),
    });
    expect(firstResult.valid).toBe(true);

    const replayResult = await controller.verifyChallenge({
      challenge: challengeResp.challenge,
      nonce: String(nonce),
    });
    expect(replayResult.valid).toBe(false);
    expect(replayResult.reason).toMatch(/replay/i);
  });

  it('prevents non-privileged users from submitting telemetry for another userId', async () => {
    const mockForest = { scoreBiometrics: jest.fn().mockResolvedValue({ verdict: 'CLEAN' }) };
    const mockAst = { evaluateMutationVelocity: jest.fn().mockReturnValue({ flags: [] }) };
    const controller = new AntiCheatBiometricsController(
      mockForest as any,
      mockAst as any,
    );

    await expect(
      controller.ingestBiometrics(
        {
          sessionId: 's1',
          userId: 'victim-user',
          battleId: 'b1',
          sampleCount: 10,
          dwellMeanMs: 80,
          dwellStdDevMs: 5,
          flightMeanMs: 110,
          flightStdDevMs: 8,
          flightShannonEntropy: 3.1,
          collectedAt: Date.now(),
        },
        { user: { id: 'attacker-user', role: UserRole.USER } },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
