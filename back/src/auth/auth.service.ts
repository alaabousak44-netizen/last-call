import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: AuthenticatedUser; token: string }> {
    if (dto.role === Role.PARTNER && !dto.business) {
      throw new BadRequestException('Business information is required for partner accounts');
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            firstName: dto.firstName,
            lastName: dto.lastName,
            email: dto.email,
            passwordHash,
            phone: dto.phone ?? null,
            role: dto.role,
            ...(dto.role === Role.PARTNER && dto.business
              ? {
                  business: {
                    create: {
                      name: dto.business.name,
                      description: dto.business.description,
                      phone: dto.business.phone,
                      address: dto.business.address,
                      city: dto.business.city,
                      imageUrl: dto.business.imageUrl ?? null,
                    },
                  },
                }
              : {}),
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            createdAt: true,
            business: {
              select: {
                id: true,
                name: true,
                city: true,
                address: true,
                phone: true,
                description: true,
                imageUrl: true,
              },
            },
          },
        });

        return user;
      });

      const token = await this.signToken(created);

      this.logger.log(
        created.role === Role.PARTNER ? 'PARTNER_REGISTERED' : 'USER_REGISTERED',
        {
          userId: created.id,
          role: created.role,
          businessId: created.business?.id ?? null,
        },
      );

      return { user: created, token };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<{ user: AuthenticatedUser; token: string }> {
    const account = await this.usersService.findCredentialsByEmail(dto.email);
    const isPasswordValid = await this.passwordService.verify(
      dto.password,
      account?.passwordHash,
    );

    if (!account || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { passwordHash: _ignored, ...safeUser } = account;
    const token = await this.signToken(safeUser);

    this.logger.log('USER_LOGIN', {
      userId: safeUser.id,
      role: safeUser.role,
    });

    return { user: safeUser, token };
  }

  private async signToken(user: AuthenticatedUser): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
    });
  }
}
