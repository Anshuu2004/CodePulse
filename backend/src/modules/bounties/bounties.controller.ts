import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { BountiesService } from './bounties.service';
import type { BountyItem, CreateBountyPayload } from './bounties.service';

export interface ClaimBountyDto {
  claimantUsername?: string;
  claimerUsername?: string;
  prUrl?: string;
  txHash?: string;
  escrowTxHash?: string;
}

@Controller('bounties')
export class BountiesController {
  constructor(private readonly bountiesService: BountiesService) {}

  @Get()
  listBounties(@Query('status') status?: string): Promise<BountyItem[]> {
    return this.bountiesService.listBounties(status);
  }

  @Post()
  createBounty(@Body() payload: CreateBountyPayload): Promise<BountyItem> {
    return this.bountiesService.createBounty(payload);
  }

  @Post(':id/claim')
  claimBountyById(
    @Param('id') id: string,
    @Body() body: ClaimBountyDto,
  ): Promise<BountyItem> {
    const claimer = body.claimantUsername || body.claimerUsername || '';
    return this.bountiesService.claimBountyById(
      id,
      claimer,
      body.prUrl,
      body.txHash || body.escrowTxHash,
    );
  }

  @Post('issue/:issueNumber/claim')
  claimBountyByIssue(
    @Param('issueNumber', ParseIntPipe) issueNumber: number,
    @Body() body: ClaimBountyDto,
  ): Promise<BountyItem> {
    const claimer = body.claimantUsername || body.claimerUsername || '';
    return this.bountiesService.claimBounty(
      issueNumber,
      claimer,
      body.prUrl,
      body.txHash || body.escrowTxHash,
    );
  }
}
