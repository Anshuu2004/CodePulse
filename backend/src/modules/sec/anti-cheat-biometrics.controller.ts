import {
  Controller,
  ForbiddenException,
  Post,
  Get,
  Body,
  Param,
  NotFoundException,
  HttpCode,
  HttpStatus,
  Logger,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard, UserRole } from '../../common/guards/roles.guard';
import {
  IsolationForestDetectorService,
  BiometricFeatureVector,
  IsolationForestVerdict,
} from './isolation-forest-detector.service';
import {
  AstMutationVelocityService,
  CodeMutationEvent,
  AstVelocityEvaluationResult,
  RefereeArbitrationTicket,
} from './ast-mutation-velocity.service';

export interface IngestBiometricsDto {
  sessionId: string;
  userId: string;
  battleId: string;
  sampleCount: number;
  dwellMeanMs: number;
  dwellStdDevMs: number;
  flightMeanMs: number;
  flightStdDevMs: number;
  flightShannonEntropy: number;
  burstVelocity?: number;
  pasteRatio?: number;
  backspaceEntropy?: number;
  collectedAt: number;
}

export interface IngestAstMutationDto {
  battleId: string;
  userId: string;
  sessionId: string;
  previousCode: string;
  currentCode: string;
  insertedText: string;
  elapsedMs: number;
  timestamp: number;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('anticheat')
export class AntiCheatBiometricsController {
  private readonly logger = new Logger(AntiCheatBiometricsController.name);

  constructor(
    private readonly isolationForest: IsolationForestDetectorService,
    private readonly astVelocityService: AstMutationVelocityService
  ) {}

  private resolveScopedUserId(
    dtoUserId: string,
    req?: { user?: { id?: string; sub?: string; role?: string } },
  ): string {
    const authUserId = req?.user?.id || req?.user?.sub;
    const role = req?.user?.role;
    const isPrivileged =
      role === UserRole.ADMIN ||
      role === UserRole.SUPER_ADMIN ||
      role === UserRole.MODERATOR;

    if (authUserId && dtoUserId && dtoUserId !== authUserId && !isPrivileged) {
      throw new ForbiddenException(
        'Cannot submit anti-cheat telemetry for another user',
      );
    }

    return authUserId || dtoUserId;
  }

  /**
   * Ingests high-frequency client-side biometric telemetry and scores via Isolation Forest
   */
  @Post('biometrics')
  @HttpCode(HttpStatus.OK)
  async ingestBiometrics(
    @Body() dto: IngestBiometricsDto,
    @Req() req?: { user?: { id?: string; sub?: string; role?: string } },
  ): Promise<IsolationForestVerdict> {
    const scopedUserId = this.resolveScopedUserId(dto.userId, req);
    const featureVector: BiometricFeatureVector = {
      sessionId: dto.sessionId,
      userId: scopedUserId,
      battleId: dto.battleId,
      dwellMean: dto.dwellMeanMs,
      dwellStdDev: dto.dwellStdDevMs,
      flightMean: dto.flightMeanMs,
      flightStdDev: dto.flightStdDevMs,
      flightEntropy: dto.flightShannonEntropy,
      backspaceEntropy: dto.backspaceEntropy ?? 0.5,
      burstVelocity: dto.burstVelocity ?? 8.0,
      pasteRatio: dto.pasteRatio ?? 0.0,
      timestamp: dto.collectedAt || Date.now(),
    };

    return await this.isolationForest.scoreBiometrics(featureVector);
  }

  /**
   * Evaluates code document mutation velocity and AST complexity in real time
   */
  @Post('ast-mutation')
  @HttpCode(HttpStatus.OK)
  evaluateAstMutation(
    @Body() dto: IngestAstMutationDto,
    @Req() req?: { user?: { id?: string; sub?: string; role?: string } },
  ): AstVelocityEvaluationResult {
    const scopedUserId = this.resolveScopedUserId(dto.userId, req);
    const event: CodeMutationEvent = {
      battleId: dto.battleId,
      userId: scopedUserId,
      sessionId: dto.sessionId,
      previousCode: dto.previousCode || '',
      currentCode: dto.currentCode || '',
      insertedText: dto.insertedText || '',
      elapsedMs: dto.elapsedMs || 50,
      timestamp: dto.timestamp || Date.now(),
    };

    return this.astVelocityService.evaluateMutationVelocity(event);
  }

  /**
   * Retrieves an immutable cryptographic referee arbitration ticket
   */
  @Get('arbitration/:ticketId')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR)
  getArbitrationTicket(
    @Param('ticketId') ticketId: string
  ): RefereeArbitrationTicket {
    const ticket = this.astVelocityService.getArbitrationTicket(ticketId);
    if (!ticket) {
      throw new NotFoundException(`Arbitration ticket ${ticketId} not found.`);
    }
    return ticket;
  }

  /**
   * Lists all active referee arbitration tickets for tournament judges
   */
  @Get('arbitration')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR)
  listActiveArbitrationTickets(): RefereeArbitrationTicket[] {
    return this.astVelocityService.getAllActiveTickets();
  }
}
