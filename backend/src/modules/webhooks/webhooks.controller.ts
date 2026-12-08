import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import * as net from 'net';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../../common/guards/roles.guard';
import { WebhookDispatcherService } from './webhook-dispatcher.service';
import {
  CreateWebhookSubscriptionDto,
  DispatchWebhookDto,
  UpdateWebhookSubscriptionDto,
} from './dto/webhook.dto';

interface AuthenticatedRequest {
  user?: {
    id?: string;
    sub?: string;
    role?: string;
  };
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((octet) => Number(octet));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(host: string): boolean {
  const normalized = host.replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const ipVersion = net.isIP(normalized);
  if (ipVersion === 4) {
    return isPrivateIpv4(normalized);
  }
  if (ipVersion === 6) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) {
        return isPrivateIpv4(mapped);
      }
      return true;
    }
  }
  return false;
}

export function assertSafeWebhookUrl(rawUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Invalid webhook URL');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException('Webhook URL must use http or https protocol');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    isPrivateIp(hostname)
  ) {
    throw new BadRequestException('Webhook URL targets a restricted internal or private network address');
  }
}

@ApiTags('webhooks')
@UseGuards(JwtAuthGuard)
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhookService: WebhookDispatcherService) {}

  private extractUser(req: AuthenticatedRequest): { userId: string; isAdmin: boolean } {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) {
      throw new UnauthorizedException('Authenticated user identifier is required');
    }
    const role = req.user?.role;
    const isAdmin = role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;
    return { userId, isAdmin };
  }

  private async verifySubscriptionAccess(id: string, req: AuthenticatedRequest) {
    const { userId, isAdmin } = this.extractUser(req);
    const subscription = await this.webhookService.getSubscription(id);
    if (!isAdmin && subscription?.userId !== userId) {
      throw new ForbiddenException('You do not have permission to access this webhook subscription');
    }
    return subscription;
  }

  @Post()
  @ApiOperation({ summary: 'Register a new webhook subscription' })
  @ApiResponse({ status: 201, description: 'Webhook subscription created' })
  async createWebhook(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateWebhookSubscriptionDto,
  ) {
    const { userId } = this.extractUser(req);
    assertSafeWebhookUrl(dto.url);
    return this.webhookService.createSubscription(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all registered webhook subscriptions' })
  async listWebhooks(@Req() req: AuthenticatedRequest) {
    const { userId } = this.extractUser(req);
    return this.webhookService.listSubscriptions(userId);
  }

  @Post(':id/test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a test webhook event to verify endpoint connectivity' })
  async testEndpoint(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const subscription = await this.verifySubscriptionAccess(id, req);
    assertSafeWebhookUrl(subscription.url);
    return this.webhookService.testEndpoint(id);
  }

  @Post('subscriptions')
  @ApiOperation({ summary: 'Register a new webhook subscription (alias)' })
  @ApiResponse({ status: 201, description: 'Webhook subscription created' })
  async createSubscription(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateWebhookSubscriptionDto,
  ) {
    const { userId } = this.extractUser(req);
    assertSafeWebhookUrl(dto.url);
    return this.webhookService.createSubscription(userId, dto);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List all registered webhook subscriptions (alias)' })
  async listSubscriptions(@Req() req: AuthenticatedRequest) {
    const { userId } = this.extractUser(req);
    return this.webhookService.listSubscriptions(userId);
  }

  @Get('subscriptions/:id')
  @ApiOperation({ summary: 'Get details and delivery history for a webhook subscription' })
  async getSubscription(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.verifySubscriptionAccess(id, req);
  }

  @Patch('subscriptions/:id')
  @ApiOperation({ summary: 'Update webhook subscription details or status' })
  async updateSubscription(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateWebhookSubscriptionDto,
  ) {
    await this.verifySubscriptionAccess(id, req);
    if (dto.url) {
      assertSafeWebhookUrl(dto.url);
    }
    return this.webhookService.updateSubscription(id, dto);
  }

  @Delete('subscriptions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a webhook subscription' })
  async deleteSubscription(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    await this.verifySubscriptionAccess(id, req);
    await this.webhookService.deleteSubscription(id);
  }

  @Post('dispatch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger a platform event dispatch to subscribed webhooks' })
  async dispatchEvent(
    @Req() req: AuthenticatedRequest,
    @Body() dto: DispatchWebhookDto,
  ) {
    const { userId } = this.extractUser(req);
    return this.webhookService.dispatchEvent(dto, userId);
  }

  @Get('logs')
  @ApiOperation({ summary: 'Get developer webhook delivery logs for dashboard telemetry' })
  async getDeliveryLogs(
    @Req() req: AuthenticatedRequest,
    @Query('subscriptionId') subscriptionId?: string,
    @Query('limit') limit?: number,
  ) {
    if (subscriptionId) {
      await this.verifySubscriptionAccess(subscriptionId, req);
    } else {
      this.extractUser(req);
    }
    return this.webhookService.getDeliveryLogs(subscriptionId, limit ? Number(limit) : 50);
  }

  @Get('dlq')
  @ApiOperation({ summary: 'Inspect Dead-Letter Queue (DLQ) exhausted deliveries' })
  async getDeadLetterQueue(@Req() req: AuthenticatedRequest) {
    const { userId } = this.extractUser(req);
    return this.webhookService.getDeadLetterQueue(userId);
  }

  @Post('deliveries/:id/redeliver')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'One-click manual replay / redelivery of a failed or DLQ webhook delivery' })
  async redeliverWebhook(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    this.extractUser(req);
    return this.webhookService.redeliverWebhook(id);
  }
}
