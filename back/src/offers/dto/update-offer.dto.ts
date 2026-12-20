import { ApiPropertyOptional } from '@nestjs/swagger';
import { OfferCategory, OfferStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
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

export class UpdateOfferDto {
  @ApiPropertyOptional({ example: 'Updated Croissant Basket' })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(3)
  @MaxLength(140)
  title?: string;

  @ApiPropertyOptional()
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(10)
  @MaxLength(1200)
  description?: string;

  @ApiPropertyOptional({ enum: OfferCategory })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @ApiPropertyOptional({ nullable: true })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : trimString({ value }),
  )
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsImageSource({ message: 'Offer image must be a valid URL or uploaded image file' })
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: 19000 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  originalPriceKurus?: number;

  @ApiPropertyOptional({ example: 8000 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  discountedPriceKurus?: number;

  @ApiPropertyOptional({ example: 12 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  totalQuantity?: number;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  pickupStartAt?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  pickupEndAt?: string;

  @ApiPropertyOptional({ enum: OfferStatus })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OfferStatus)
  status?: OfferStatus;
}
