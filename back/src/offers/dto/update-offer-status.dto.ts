import { ApiProperty } from '@nestjs/swagger';
import { OfferStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateOfferStatusDto {
  @ApiProperty({ enum: OfferStatus, example: OfferStatus.PAUSED })
  @IsEnum(OfferStatus, { message: 'Status must be DRAFT, ACTIVE, PAUSED, or ARCHIVED' })
  status: OfferStatus;
}
