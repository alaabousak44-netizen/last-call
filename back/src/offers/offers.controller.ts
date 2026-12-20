import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AUTH_COOKIE_NAME } from '../common/constants/auth.constants.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { CreateOfferDto } from './dto/create-offer.dto.js';
import { QueryOffersDto, QueryPartnerOffersDto } from './dto/query-offers.dto.js';
import { UpdateOfferStatusDto } from './dto/update-offer-status.dto.js';
import { UpdateOfferDto } from './dto/update-offer.dto.js';
import { OffersService } from './offers.service.js';

@ApiTags('Offers')
@Controller('offers')
export class OffersController {
  constructor(private readonly offersService: OffersService) {}

  @Public()
  @Get()
  @ApiOkResponse({ description: 'Paginated list of active surplus food offers' })
  listPublic(@Query() query: QueryOffersDto) {
    return this.offersService.listPublicOffers(query);
  }

  // Static paths MUST be registered before `:id` on Express adapter
  @Public()
  @Get('stats')
  @ApiOkResponse({
    description:
      'Accurate database-aggregated marketplace statistics (active offers, partner businesses, average discount)',
  })
  getStats() {
    return this.offersService.getMarketplaceStats();
  }

  @Get('partner/me')
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'List of all offers owned by the authenticated partner business' })
  listPartnerOffers(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryPartnerOffersDto,
  ) {
    return this.offersService.listPartnerOffers(user, query);
  }

  @Public()
  @Get(':id')
  @ApiOkResponse({ description: 'Detailed view of a food surplus offer' })
  getById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.offersService.getOfferById(id, viewer);
  }

  @Post()
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiCreatedResponse({ description: 'New surplus offer created' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOfferDto) {
    return this.offersService.createOffer(user, dto);
  }

  @Patch(':id')
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'Surplus offer updated' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOfferDto,
  ) {
    return this.offersService.updateOffer(user, id, dto);
  }

  @Patch(':id/status')
  @Roles(Role.PARTNER)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'Surplus offer status updated (publish, pause, archive, draft)' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOfferStatusDto,
  ) {
    return this.offersService.updateOfferStatus(user, id, dto);
  }
}
