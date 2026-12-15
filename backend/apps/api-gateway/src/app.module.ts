import { Module } from '@nestjs/common';
import { AppConfigModule } from '../../../libs/shared/src/config/app-config.module';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    AppConfigModule,
    ClientsModule.registerAsync([
      {
        name: 'AUTH_SERVICE',
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('AUTH_SERVICE_HOST', '127.0.0.1'),
            port: config.get<number>('AUTH_SERVICE_TCP_PORT', 4001),
          },
        }),
      },
      {
        name: 'ATTENDANCE_SERVICE',
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('ATTENDANCE_SERVICE_HOST', '127.0.0.1'),
            port: config.get<number>('ATTENDANCE_SERVICE_TCP_PORT', 4002),
          },
        }),
      },
    ]),
  ],
})
export class AppModule {}
