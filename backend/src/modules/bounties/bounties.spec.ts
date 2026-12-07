import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BountiesController } from './bounties.controller';
import { BountiesService } from './bounties.service';

describe('BountiesService & BountiesController', () => {
  let service: BountiesService;
  let controller: BountiesController;

  beforeEach(() => {
    BountiesService.resetForTests();
    service = new BountiesService({} as never);
    controller = new BountiesController(service);
  });

  it('starts empty without hardcoded demo bounties and persists created pledges', async () => {
    expect(await controller.listBounties()).toEqual([]);

    const created = await controller.createBounty({
      repoName: 'vercel/next.js',
      issueNumber: 55123,
      issueTitle: 'Fix metadata streaming hydration race condition',
      xpReward: 600,
      sponsorUsername: 'maintainer_one',
      tags: ['TypeScript', 'Next.js'],
      escrowTxHash: '0xabc123',
    });

    expect(created.status).toBe('OPEN');
    expect(created.issueUrl).toBe('https://github.com/vercel/next.js/issues/55123');
    expect(created.tags).toEqual(['TypeScript', 'Next.js']);

    const openList = await controller.listBounties('OPEN');
    expect(openList).toHaveLength(1);
    expect(openList[0].id).toBe(created.id);
  });

  it('rejects invalid xpReward, malformed repo names, and unsafe issue URLs', async () => {
    await expect(
      service.createBounty({
        repoName: 'invalid-repo',
        issueNumber: 12,
        issueTitle: 'Broken',
        xpReward: 100,
        sponsorUsername: 'dev',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createBounty({
        repoName: 'owner/repo',
        issueNumber: 12,
        issueTitle: 'Zero reward',
        xpReward: 0,
        sponsorUsername: 'dev',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createBounty({
        repoName: 'owner/repo',
        issueNumber: 12,
        issueTitle: 'Unsafe url',
        issueUrl: 'javascript:alert(1)',
        xpReward: 150,
        sponsorUsername: 'dev',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('claims an open bounty once and blocks duplicate claims', async () => {
    const created = await controller.createBounty({
      repoName: 'nestjs/nest',
      issueNumber: 901,
      issueTitle: 'Preserve AsyncLocalStorage context in WebSocket gateway',
      xpReward: 450,
      sponsorUsername: 'kamil',
      tags: ['NestJS'],
    });

    const claimed = await controller.claimBountyById(created.id, {
      claimantUsername: 'contributor_x',
      prUrl: 'https://github.com/nestjs/nest/pull/902',
      txHash: '0xrelease999',
    });

    expect(claimed.status).toBe('CLAIMED');
    expect(claimed.claimantUsername).toBe('contributor_x');
    expect(claimed.claimPrUrl).toBe('https://github.com/nestjs/nest/pull/902');
    expect(await controller.listBounties('OPEN')).toHaveLength(0);
    expect(await controller.listBounties('CLAIMED')).toHaveLength(1);

    await expect(
      controller.claimBountyById(created.id, {
        claimantUsername: 'another_dev',
        prUrl: 'https://github.com/nestjs/nest/pull/903',
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      controller.claimBountyById('missing_id', {
        claimantUsername: 'contributor_x',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
