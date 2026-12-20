import { ApiPropertyOptional } from '@nestjs/swagger';
import { OfferCategory, OfferStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export type OfferSortOption = 'pickupSoon' | 'priceAsc' | 'discountDesc' | 'newest';

export class QueryOffersDto {
  @ApiPropertyOptional({ description: 'Search by offer title, description, or business name' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: OfferCategory })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim().toUpperCase() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @ApiPropertyOptional({ description: 'Filter by city or neighborhood address' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ description: 'Maximum discounted price in kuruş' })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(100)
  maxPriceKurus?: number;

  @ApiPropertyOptional({ description: 'Show only offers with availableQuantity > 0', default: false })
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  availableOnly?: boolean;

  @ApiPropertyOptional({
    enum: ['pickupSoon', 'priceAsc', 'discountDesc', 'newest'],
    default: 'pickupSoon',
  })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsIn(['pickupSoon', 'priceAsc', 'discountDesc', 'newest'])
  sortBy?: OfferSortOption;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 12, minimum: 1, maximum: 50 })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class QueryPartnerOffersDto {
  @ApiPropertyOptional({ enum: OfferStatus })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim().toUpperCase() : undefined,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OfferStatus)
  status?: OfferStatus;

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
