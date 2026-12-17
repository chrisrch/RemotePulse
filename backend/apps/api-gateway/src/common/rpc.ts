import { HttpException, HttpStatus } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { firstValueFrom, timeout, TimeoutError } from "rxjs";

export async function callRpc<T>(client: ClientProxy, pattern: unknown, payload: unknown): Promise<T> {
  try {
    return await firstValueFrom(client.send<T>(pattern as never, payload).pipe(timeout(10_000)));
  } catch (err) {
    if (err instanceof TimeoutError) {
      throw new HttpException(
        { statusCode: HttpStatus.GATEWAY_TIMEOUT, message: 'Upstream service timed out' },
        HttpStatus.GATEWAY_TIMEOUT,
      );
    }
    const rpcError =
      typeof (err as { getError?: () => unknown })?.getError === 'function'
        ? ((err as { getError: () => unknown }).getError() as { statusCode?: number; message?: string })
        : (err as { statusCode?: number; message?: string });
    const status =
      typeof rpcError?.statusCode === 'number' && rpcError.statusCode >= 400 && rpcError.statusCode < 600
        ? rpcError.statusCode
        : HttpStatus.BAD_GATEWAY;
    const message = rpcError?.message ?? 'Upstream service error';
    throw new HttpException({ statusCode: status, message }, status);
  }
}
