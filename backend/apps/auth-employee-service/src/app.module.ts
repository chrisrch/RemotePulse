import { Module } from '@nestjs/common';
import { AppConfigModule } from '../../../libs/shared/src/config/app-config.module';
import { DatabaseModule } from '../../../libs/shared/src/database/database.module';
import { EmployeeController } from './employee.controller';

@Module({
  imports: [AppConfigModule, DatabaseModule.register()],
  controllers: [EmployeeController],
})
export class AppModule {}
