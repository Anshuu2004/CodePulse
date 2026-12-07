import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { Roles, RolesGuard, UserRole } from '../guards/roles.guard';
import { BinaryWalService } from './binary-wal.service';
import type { WalMetrics, WalRecoveryReport } from './binary-wal.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@Controller('storage/wal')
export class BinaryWalController {
  constructor(private readonly walService: BinaryWalService) {}

  @Get('metrics')
  public getMetrics(): WalMetrics {
    return this.walService.getMetrics();
  }

  @Post('flush')
  @HttpCode(HttpStatus.OK)
  public flush(): { flushed: boolean; currentLsn: string } {
    this.walService.flushBuffer(true);
    return {
      flushed: true,
      currentLsn: this.walService.getCurrentLsn().toString(),
    };
  }

  @Post('recover')
  @HttpCode(HttpStatus.OK)
  public recover(): WalRecoveryReport {
    return this.walService.recover();
  }
}
