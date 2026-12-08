import 'reflect-metadata';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

jest.mock('./webhook-dispatcher.service', () => ({
  WebhookDispatcherService: class MockWebhookDispatcherService {},
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const {
  WebhooksController,
  assertSafeWebhookUrl,
} = require('./webhooks.controller') as typeof import('./webhooks.controller');

describe('WebhooksController Auth, Ownership & SSRF Protection', () => {
  let controller: InstanceType<typeof WebhooksController>;
  let mockService: {
    createSubscription: jest.Mock;
    listSubscriptions: jest.Mock;
    getSubscription: jest.Mock;
    testEndpoint: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      createSubscription: jest.fn().mockResolvedValue({ id: 'sub-1' }),
      listSubscriptions: jest.fn().mockResolvedValue([]),
      getSubscription: jest.fn().mockResolvedValue({
        id: 'sub-1',
        userId: 'user-owner',
        url: 'https://hooks.example.com/events',
      }),
      testEndpoint: jest.fn().mockResolvedValue({ success: true }),
    };
    controller = new WebhooksController(mockService as any);
  });

  it('requires JwtAuthGuard at controller class level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, WebhooksController);
    expect(guards).toEqual(expect.arrayContaining([JwtAuthGuard]));
  });

  it('passes authenticated userId instead of undefined when creating webhooks', async () => {
    await controller.createWebhook(
      { user: { id: 'user-123' } },
      { url: 'https://hooks.example.com/cb', events: ['battle.ended'] },
    );

    expect(mockService.createSubscription).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({ url: 'https://hooks.example.com/cb' }),
    );
  });

  it('rejects unauthenticated requests missing user id', async () => {
    await expect(
      controller.createWebhook(
        {},
        { url: 'https://hooks.example.com/cb', events: ['battle.ended'] },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('enforces subscription ownership on testEndpoint', async () => {
    await expect(
      controller.testEndpoint({ user: { id: 'attacker-user', role: 'USER' } }, 'sub-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(mockService.testEndpoint).not.toHaveBeenCalled();

    await controller.testEndpoint({ user: { id: 'user-owner', role: 'USER' } }, 'sub-1');
    expect(mockService.testEndpoint).toHaveBeenCalledWith('sub-1');
  });

  it('blocks private IP ranges, loopback, and metadata URLs against SSRF', () => {
    const blockedUrls = [
      'http://127.0.0.1:8080/hook',
      'http://localhost:3000/internal',
      'http://169.254.169.254/latest/meta-data',
      'http://10.0.0.5/hook',
      'http://192.168.1.10/hook',
      'http://172.16.0.2/hook',
      'http://[::1]:3000/hook',
      'file:///etc/passwd',
    ];

    for (const url of blockedUrls) {
      expect(() => assertSafeWebhookUrl(url)).toThrow(BadRequestException);
    }

    expect(() => assertSafeWebhookUrl('https://api.example.com/webhooks')).not.toThrow();
  });
});
