import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OfferCategory, OfferStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsImageSource } from '../../common/validators/is-image-source.validator.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateOfferDto {
  @ApiProperty({ example: 'Evening Croissant & Pastry Surprise Box' })
  @Transform(trimString)
  @IsString()
  @MinLength(3, { message: 'Offer title must be at least 3 characters' })
  @MaxLength(140)
  title: string;

  @ApiProperty({ example: 'Assortment of 6 freshly baked butter pastries from today.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10, { message: 'Offer description must be at least 10 characters' })
  @MaxLength(1200)
  description: string;

  @ApiProperty({ enum: OfferCategory, example: OfferCategory.BAKERY })
  @IsEnum(OfferCategory, { message: 'Category must be BAKERY, MEALS, PASTRIES, GROCERIES, or OTHER' })
  category: OfferCategory;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a',
    description: 'Public http/https URL or uploaded base64 data:image URI',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : trimString({ value }),
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsImageSource({ message: 'Offer image must be a valid URL or uploaded image file' })
  imageUrl?: string;

  @ApiProperty({ example: 18500, description: 'Original price in Turkish kuruş (1 ₺ = 100 kuruş)' })
  @Type(() => Number)
  @IsInt({ message: 'Original price must be an integer in kuruş' })
  @Min(100, { message: 'Original price must be at least 100 kuruş (₺1.00)' })
  @Max(10_000_000)
  originalPriceKurus: number;

  @ApiProperty({ example: 7500, description: 'Discounted price in Turkish kuruş (must be < original)' })
  @Type(() => Number)
  @IsInt({ message: 'Discounted price must be an integer in kuruş' })
  @Min(100, { message: 'Discounted price must be at least 100 kuruş (₺1.00)' })
  @Max(10_000_000)
  discountedPriceKurus: number;

  @ApiProperty({ example: 10 })
  @Type(() => Number)
  @IsInt({ message: 'Total quantity must be a whole number' })
  @Min(1, { message: 'Total quantity must be at least 1' })
  @Max(500)
  totalQuantity: number;

  @ApiProperty({ example: '2026-12-20T17:00:00.000Z' })
  @IsDateString({}, { message: 'Pickup start must be a valid ISO date-time' })
  pickupStartAt: string;

  @ApiProperty({ example: '2026-12-20T20:00:00.000Z' })
  @IsDateString({}, { message: 'Pickup end must be a valid ISO date-time' })
  pickupEndAt: string;

  @ApiPropertyOptional({ enum: [OfferStatus.ACTIVE, OfferStatus.DRAFT], default: OfferStatus.ACTIVE })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn([OfferStatus.ACTIVE, OfferStatus.DRAFT], {
    message: 'Initial status must be ACTIVE or DRAFT',
  })
  status?: OfferStatus;
}
