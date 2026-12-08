import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard, UserRole } from '../../common/guards/roles.guard';
import { PowService } from './pow.service';
import type {
  PowChallengeResponse,
  PowTrafficMetrics,
  PowVerificationResult,
} from './pow.service';

@ApiTags('security')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('security/pow')
export class PowController {
  constructor(private readonly powService: PowService) {}

  @Get('challenge')
  @ApiOperation({
    summary: 'Request a dynamic cryptographic Proof-of-Work challenge',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns a signed SHA-256 PoW challenge calibrated to current traffic load',
  })
  getChallenge(): PowChallengeResponse {
    return this.powService.generateChallenge();
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify a Proof-of-Work challenge nonce with server-side replay protection',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns server-side SHA-256 PoW verification result',
  })
  async verifyChallenge(
    @Body() body: { challenge?: string; nonce?: string },
  ): Promise<PowVerificationResult> {
    if (
      typeof body?.challenge !== 'string' ||
      typeof body?.nonce !== 'string' ||
      !body.challenge.trim() ||
      !body.nonce.trim()
    ) {
      throw new BadRequestException('Both challenge and nonce are required');
    }

    return this.powService.verifySolution(body.challenge, body.nonce);
  }

  @Get('status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MODERATOR)
  @ApiOperation({
    summary: 'Inspect current PoW difficulty calibration and traffic surge telemetry',
  })
  getStatus(): PowTrafficMetrics {
    return this.powService.getTrafficMetrics();
  }
}
