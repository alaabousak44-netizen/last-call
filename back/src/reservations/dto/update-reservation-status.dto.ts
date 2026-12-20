import { ApiProperty } from '@nestjs/swagger';
import { ReservationStatus } from '@prisma/client';
import { IsIn } from 'class-validator';

export class UpdateReservationStatusDto {
  @ApiProperty({
    enum: [ReservationStatus.CANCELLED],
    description:
      'Customers may set CANCELLED on their own active reservation. Partners must verify pickup via POST /api/v1/reservations/verify-pickup.',
  })
  @IsIn([ReservationStatus.CANCELLED], {
    message:
      'Only CANCELLED is allowed on this endpoint. Partners must verify customer pickup codes via POST /api/v1/reservations/verify-pickup.',
  })
  status: ReservationStatus;
}
