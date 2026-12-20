import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Response } from 'express';
import { resolveAuthCookieConfig } from '../common/config/security.config.js';
import { AUTH_COOKIE_NAME } from '../common/constants/auth.constants.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly cookieBaseOptions: CookieOptions;
  private readonly cookieMaxAgeMs: number;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    const cookieConfig = resolveAuthCookieConfig(configService);
    this.cookieBaseOptions = cookieConfig.baseOptions;
    this.cookieMaxAgeMs = cookieConfig.maxAgeMs;
  }

  @Public()
  @RateLimit({ scope: 'auth:register', limit: 20, windowMs: 60_000 })
  @Post('register')
  @ApiCreatedResponse({ description: 'Account created and HttpOnly session cookie issued' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.authService.register(dto);
    this.setAuthCookie(res, token);
    return { user };
  }

  @Public()
  @RateLimit({ scope: 'auth:login', limit: 10, windowMs: 60_000, keyByBodyField: 'email' })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Authenticated and HttpOnly session cookie issued' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.authService.login(dto);
    this.setAuthCookie(res, token);
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Session cookie cleared' })
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE_NAME, this.cookieBaseOptions);
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOkResponse({ description: 'Current authenticated user profile' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  private setAuthCookie(res: Response, token: string): void {
    res.cookie(AUTH_COOKIE_NAME, token, {
      ...this.cookieBaseOptions,
      maxAge: this.cookieMaxAgeMs,
    });
  }
}
