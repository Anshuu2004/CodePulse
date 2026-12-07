import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  BattlePassService,
  type BattlePassSnapshot,
  type BattlePassTrack,
  type BattlePassXpSource,
} from './battle-pass.service';

const VALID_SOURCES: ReadonlySet<BattlePassXpSource> = new Set([
  'DAILY_CHALLENGE',
  'BATTLE_VICTORY',
  'CODE_REVIEW',
  'NSOC_PR_MERGE',
]);

@Controller('battle-pass')
export class BattlePassController {
  constructor(private readonly battlePassService: BattlePassService) {}

  @Get()
  getProgress(
    @Query('userId') userId = 'user_default',
    @Query('season') season?: string,
  ): Promise<BattlePassSnapshot> {
    const seasonNumber = season ? Math.max(1, parseInt(season, 10) || 1) : 1;
    return this.battlePassService.loadOrCreateProgress(
      userId?.trim() || 'user_default',
      seasonNumber,
    );
  }

  @Post('xp')
  recordXpEvent(
    @Body()
    body: {
      userId?: string;
      source: BattlePassXpSource;
      count?: number;
      seasonNumber?: number;
      customXp?: number;
    },
  ) {
    if (!body?.source || !VALID_SOURCES.has(body.source)) {
      throw new BadRequestException('Invalid Battle Pass XP source');
    }
    return this.battlePassService.recordXpEvent({
      userId: body.userId?.trim() || 'user_default',
      source: body.source,
      count: body.count,
      seasonNumber: body.seasonNumber,
      customXp: body.customXp,
    });
  }

  @Post('claim')
  claimReward(
    @Body()
    body: {
      userId?: string;
      tier: number;
      track: BattlePassTrack;
      seasonNumber?: number;
    },
  ) {
    if (body?.track !== 'FREE' && body?.track !== 'ELITE') {
      throw new BadRequestException('track must be FREE or ELITE');
    }
    return this.battlePassService.claimTierReward({
      userId: body.userId?.trim() || 'user_default',
      tier: Number(body.tier),
      track: body.track,
      seasonNumber: body.seasonNumber,
    });
  }

  @Patch('elite')
  toggleElite(
    @Body()
    body: {
      userId?: string;
      isEliteUnlocked: boolean;
      seasonNumber?: number;
    },
  ): Promise<BattlePassSnapshot> {
    return this.battlePassService.setEliteUnlocked(
      body?.userId?.trim() || 'user_default',
      Boolean(body?.isEliteUnlocked),
      body?.seasonNumber ?? 1,
    );
  }
}
