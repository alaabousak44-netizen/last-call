import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsersService } from '../../users/users.service.js';
import { AUTH_COOKIE_NAME, IS_PUBLIC_KEY } from '../constants/auth.constants.js';
import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

interface JwtPayload {
  sub: string;
  role: string;
}

interface RequestWithAuth extends Request {
  cookies: Record<string, string | undefined>;
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = this.extractToken(request);

    if (!token) {
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      const user = await this.usersService.findSafeById(payload.sub);

      if (!user) {
        if (isPublic) {
          return true;
        }
        throw new UnauthorizedException('Invalid or expired session');
      }

      request.user = user;
      return true;
    } catch (error) {
      if (isPublic) {
        return true;
      }
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired session');
    }
  }

  private extractToken(request: RequestWithAuth): string | null {
    const cookieToken = request.cookies?.[AUTH_COOKIE_NAME];
    if (cookieToken && cookieToken.trim().length > 0) {
      return cookieToken;
    }

    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice(7).trim();
      return bearerToken.length > 0 ? bearerToken : null;
    }

    return null;
  }
}
