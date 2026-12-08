import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard, UserRole } from '../../common/guards/roles.guard';
import { LeaderElectionService } from './leader-election.service';
import type {
  LeaderElectionMetrics,
  TournamentMasterStatus,
} from './leader-election.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tournaments/leader')
export class LeaderElectionController {
  constructor(private readonly electionService: LeaderElectionService) {}

  @Get('status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR)
  public getStatus(): TournamentMasterStatus {
    return this.electionService.getStatus();
  }

  @Get('metrics')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR)
  public getMetrics(): LeaderElectionMetrics {
    return this.electionService.getMetrics();
  }

  @Post('election')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  public async triggerElection(): Promise<{ initiated: boolean }> {
    const won = await this.electionService.startElection();
    return { initiated: won };
  }

  @Post('step-down')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  public stepDown(): { steppedDown: boolean } {
    this.electionService.stepDown();
    return { steppedDown: true };
  }

  @Post('peer')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  public registerPeer(
    @Body() body: { nodeId: string; priority: number },
  ): { registered: boolean } {
    this.electionService.registerPeer(body.nodeId, body.priority);
    return { registered: true };
  }
}
