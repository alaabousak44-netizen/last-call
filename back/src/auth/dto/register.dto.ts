import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDefined,
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsImageSource } from '../../common/validators/is-image-source.validator.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterBusinessDto {
  @ApiProperty({ example: 'Kadıköy Simit Fırını' })
  @Transform(trimString)
  @IsString()
  @MinLength(2, { message: 'Business name must be at least 2 characters' })
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'Artisanal sourdough bakery offering evening pastry boxes.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10, { message: 'Business description must be at least 10 characters' })
  @MaxLength(1000)
  description: string;

  @ApiProperty({ example: '+90 212 234 56 70' })
  @Transform(trimString)
  @IsString()
  @MinLength(6, { message: 'Business phone must be at least 6 characters' })
  @MaxLength(30)
  phone: string;

  @ApiProperty({ example: 'Bağdat Caddesi No:15, Kadıköy' })
  @Transform(trimString)
  @IsString()
  @MinLength(5, { message: 'Business address must be at least 5 characters' })
  @MaxLength(200)
  address: string;

  @ApiProperty({ example: 'Istanbul' })
  @Transform(trimString)
  @IsString()
  @MinLength(2, { message: 'City must be at least 2 characters' })
  @MaxLength(80)
  city: string;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-1509440159596-0249088772ff',
    description: 'Public http/https URL or uploaded base64 data:image URI',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : trimString({ value }),
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsImageSource({ message: 'Business image must be a valid URL or uploaded image file' })
  imageUrl?: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'Elif' })
  @Transform(trimString)
  @IsString()
  @MinLength(2, { message: 'First name must be at least 2 characters' })
  @MaxLength(60)
  firstName: string;

  @ApiProperty({ example: 'Yılmaz' })
  @Transform(trimString)
  @IsString()
  @MinLength(2, { message: 'Last name must be at least 2 characters' })
  @MaxLength(60)
  lastName: string;

  @ApiProperty({ example: 'elif@example.com.tr' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @MaxLength(160)
  email: string;

  @ApiProperty({ example: 'StrongPass123!', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128)
  password: string;

  @ApiPropertyOptional({ example: '+90 532 410 33 00' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : trimString({ value }),
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(6, { message: 'Phone number must be at least 6 characters' })
  @MaxLength(30)
  phone?: string;

  @ApiProperty({ enum: [Role.CUSTOMER, Role.PARTNER], default: Role.CUSTOMER })
  @IsIn([Role.CUSTOMER, Role.PARTNER], {
    message: 'Role must be either CUSTOMER or PARTNER',
  })
  role: Role;

  @ApiPropertyOptional({ type: RegisterBusinessDto })
  @ValidateIf((dto: RegisterDto) => dto.role === Role.PARTNER)
  @IsDefined({ message: 'Business profile details are required for partner registration' })
  @ValidateNested()
  @Type(() => RegisterBusinessDto)
  business?: RegisterBusinessDto;
}
