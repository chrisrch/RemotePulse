import { Controller, Get, Inject } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ATTENDANCE_REPOSITORY, IAttendanceRepository } from '../../../libs/shared/src/database';

@Controller('attendances')
export class AttendanceController {
  constructor(
    @Inject(ATTENDANCE_REPOSITORY) private readonly attendanceRepo: IAttendanceRepository,
  ) {}

  @Get('health')
  health() {
    return { service: 'attendance-service', status: 'ok' };
  }

  // TODO: Clock-in, WFH photo upload, attendance list/monitoring
  @MessagePattern({ cmd: 'attendance.ping' })
  ping(@Payload() data: unknown) {
    return { service: 'attendance-service', data };
  }
}
