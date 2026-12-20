import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';

export const PICKUP_CODE_FORMAT_REGEX = /^LC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;

export function normalizePickupCode(raw: unknown): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  const compact = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (/^LC[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(compact)) {
    return `LC-${compact.slice(2)}`;
  }
  return compact;
}

export class VerifyPickupCodeDto {
  @ApiProperty({
    example: 'LC-7K4M9P',
    description: 'Customer pickup verification code presented at the counter (format LC-XXXXXX)',
  })
  @Transform(({ value }: { value: unknown }) => normalizePickupCode(value))
  @IsString({ message: 'Pickup code is required' })
  @Matches(PICKUP_CODE_FORMAT_REGEX, {
    message: 'Pickup code must match format LC-XXXXXX (6 valid letters/digits after LC-)',
  })
  pickupCode: string;
}
