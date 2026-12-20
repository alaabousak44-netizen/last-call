import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AUTH_COOKIE_NAME } from '../common/constants/auth.constants.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { BusinessesService } from './businesses.service.js';
import { UpdateBusinessDto } from './dto/update-business.dto.js';

@ApiTags('Businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Public()
  @Get('cities')
  @ApiOkResponse({ description: 'List of cities with registered LastCall partner businesses' })
  async listCities() {
    const cities = await this.businessesService.getAvailableCities();
    return { cities };
  }

  @Get('me')
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'Partner business profile and overview statistics' })
  getMyDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.businessesService.getMyBusinessDashboard(user.id);
  }

  @Patch('me')
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'Updated partner business profile' })
  updateMyBusiness(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessesService.updateMyBusiness(user.id, dto);
  }
}
