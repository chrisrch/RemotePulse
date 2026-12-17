import { Global, Module } from "@nestjs/common";
import { ClientProxyFactory, Transport } from "@nestjs/microservices";
import { ATTENDANCE_CLIENT, EMPLOYEE_CLIENT } from "./clients.tokens";
import { ConfigService } from "@nestjs/config";

@Global()
@Module({
  providers: [
    {
      provide: EMPLOYEE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        ClientProxyFactory.create({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('EMPLOYEE_HOST', '127.0.0.1'),
            port: Number(config.get<string>('EMPLOYEE_TCP_PORT', '4001')),
          },
        }),
    },
    {
      provide: ATTENDANCE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        ClientProxyFactory.create({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('ATTENDANCE_HOST', '127.0.0.1'),
            port: Number(config.get<string>('ATTENDANCE_TCP_PORT', '4002')),
          },
        }),
    },
  ],
  exports: [EMPLOYEE_CLIENT, ATTENDANCE_CLIENT],
})
export class GatewayClientsModule { }
