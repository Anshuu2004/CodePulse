import { Module } from '@nestjs/common';
import { BattlePassController } from './battle-pass.controller';
import { BattlePassService } from './battle-pass.service';
import { SeasonPassService } from './season-pass.service';

@Module({
  controllers: [BattlePassController],
  providers: [BattlePassService, SeasonPassService],
  exports: [BattlePassService, SeasonPassService],
})
export class GamificationModule {}
