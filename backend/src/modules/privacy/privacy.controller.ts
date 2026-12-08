import {
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../../common/guards/roles.guard';
import { AnonymizerService, GdprPurgeReceipt } from './anonymizer.service';

@UseGuards(JwtAuthGuard)
@Controller('privacy')
export class PrivacyController {
  constructor(private readonly anonymizerService: AnonymizerService) {}

  @Post('delete-account/:id')
  @HttpCode(HttpStatus.OK)
  async deleteAccount(
    @Param('id') id: string,
    @Req() req?: { user?: { id?: string; sub?: string; role?: string } },
  ): Promise<GdprPurgeReceipt> {
    const authUserId = req?.user?.id || req?.user?.sub;
    if (!authUserId) {
      throw new UnauthorizedException('Authenticated user identity required');
    }

    const role = req?.user?.role;
    const isAdmin = role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;
    if (authUserId !== id && !isAdmin) {
      throw new ForbiddenException('You can only request account deletion for your own account');
    }

    return this.anonymizerService.purgeAndAnonymizeUser(id);
  }
}
