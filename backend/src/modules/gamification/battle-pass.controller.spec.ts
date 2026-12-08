import { BadRequestException } from '@nestjs/common';
import { BattlePassController } from './battle-pass.controller';
import { BattlePassService } from './battle-pass.service';

describe('BattlePassController', () => {
  let service: BattlePassService;
  let controller: BattlePassController;

  beforeEach(() => {
    service = new BattlePassService();
    controller = new BattlePassController(service);
  });

  it('loads season progress, advances quests via XP events, unlocks elite, and claims tier rewards', async () => {
    const initial = await controller.getProgress('usr_bp_1', '1');
    expect(initial.currentTier).toBe(1);
    expect(initial.claimedFree).toEqual([]);

    const xpOutcome = await controller.recordXpEvent({
      userId: 'usr_bp_1',
      source: 'NSOC_PR_MERGE',
      count: 2,
    });
    expect(xpOutcome.newTier).toBeGreaterThanOrEqual(6);

    const eliteSnap = await controller.toggleElite({
      userId: 'usr_bp_1',
      isEliteUnlocked: true,
    });
    expect(eliteSnap.isEliteUnlocked).toBe(true);

    const claimOutcome = await controller.claimReward({
      userId: 'usr_bp_1',
      tier: 2,
      track: 'ELITE',
    });
    expect(claimOutcome.claimedReward.tier).toBe(2);
    expect(claimOutcome.snapshot.claimedElite).toContain(2);
    expect(claimOutcome.snapshot.inventory).toHaveLength(1);
  });

  it('rejects invalid XP sources and invalid tracks', () => {
    expect(() =>
      controller.recordXpEvent({
        userId: 'usr_bp_1',
        source: 'INVALID' as never,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      controller.claimReward({
        userId: 'usr_bp_1',
        tier: 1,
        track: 'PLATINUM' as never,
      }),
    ).toThrow(BadRequestException);
  });
});
