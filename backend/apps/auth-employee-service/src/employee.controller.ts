import { Controller, Get, Inject } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ATTENDANCE_REPOSITORY, IAttendanceRepository } from '../../../libs/shared/src/database';

@Controller('employees')
export class EmployeeController {
  constructor(
    @Inject(ATTENDANCE_REPOSITORY) private readonly attendanceRepo: IAttendanceRepository,
  ) {}

  @Get('health')
  health() {
    return { service: 'auth-employee-service', status: 'ok' };
  }

  // TODO: Employee login, CRUD (HRD admin), JWT issue
  @MessagePattern({ cmd: 'auth.ping' })
  ping(@Payload() data: unknown) {
    return { service: 'auth-employee-service', data };
  }
}
