import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { join } from 'path';
import { EmployeeController } from './employee.controller';
import { EmployeeService } from './employee.service';
import { employeeRepositoryProvider } from './repositories/employee-repository.factory';
import { IEmployeeRepository } from './repositories/employee-repository.interface';
import { DatabaseModule } from '@apps/database';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { auditRepositoryProvider } from './repositories/audit-repositor.factory';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(process.cwd(), '../.env'), join(process.cwd(), '.env')],
    }),
    DatabaseModule.forRoot(),
  ],
  controllers: [EmployeeController, AuditController],
  providers: [EmployeeService, AuditService, employeeRepositoryProvider, auditRepositoryProvider],
  exports: [IEmployeeRepository],
})
export class EmployeeModule { }
