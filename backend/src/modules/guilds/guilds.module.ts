import { Module } from '@nestjs/common';
import { GuildsController } from './guilds.controller';
import { GuildsService } from './guilds.service';
import { GuildBattlesService } from './guild-battles.service';
import { TerritoryConquestService } from './territory-conquest.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GuildsController],
  providers: [GuildsService, GuildBattlesService, TerritoryConquestService],
  exports: [GuildsService, GuildBattlesService, TerritoryConquestService],
})
export class GuildsModule {}
