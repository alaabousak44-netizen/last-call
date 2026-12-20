import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReservationStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class QueryReservationsDto {
  @ApiPropertyOptional({ enum: ReservationStatus })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim().toUpperCase() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;

  @ApiPropertyOptional({
    enum: ['active', 'history'],
    description: 'Optional customer convenience filter: active (RESERVED) or history (PICKED_UP, CANCELLED, EXPIRED)',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['active', 'history'])
  scope?: 'active' | 'history';

  @ApiPropertyOptional({ format: 'uuid' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4')
  offerId?: string;

  @ApiPropertyOptional({ description: 'Search by customer name, email, offer title, or exact verified pickup code' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
