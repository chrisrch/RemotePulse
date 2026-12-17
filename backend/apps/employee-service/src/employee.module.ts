import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { join } from 'path';
import { EmployeeController } from './employee.controller';
import { EmployeeService } from './employee.service';
import { employeeRepositoryProvider } from './repositories/employee-repository.factory';
import { IEmployeeRepository } from './repositories/employee-repository.interface';
import { DatabaseModule } from '@apps/database';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(__dirname, '../../../.env'), join(__dirname, '../../.env'), '.env'],
    }),
    DatabaseModule.forRoot(),
  ],
  controllers: [EmployeeController],
  providers: [EmployeeService, employeeRepositoryProvider],
  exports: [IEmployeeRepository],
})
export class EmployeeModule { }
