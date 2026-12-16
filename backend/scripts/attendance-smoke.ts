import 'reflect-metadata';
import { ClientProxy, ClientProxyFactory, Transport } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { ATTENDANCE_PATTERNS } from '@shared/index';

const EMPLOYEE_ID = process.env.TEST_EMPLOYEE_ID ?? '22222222-2222-4222-8222-222222222222';

const client: ClientProxy = ClientProxyFactory.create({
  transport: Transport.TCP,
  options: { host: '127.0.0.1', port: 4002 },
});

const call = <T>(pattern: object, payload: unknown): Promise<T> =>
  firstValueFrom(client.send<T>(pattern, payload).pipe(timeout(10_000)));

const expectError = async (label: string, pattern: object, payload: unknown, statusCode: number) => {
  try {
    await call(pattern, payload);
    console.error(`FAIL [${label}] expected error ${statusCode}, got success`);
    process.exitCode = 1;
  } catch (err) {
    const e = err as { statusCode?: number; message?: unknown };
    const ok = e.statusCode === statusCode;
    console.log(`${ok ? 'PASS' : 'FAIL'} [${label}] ${JSON.stringify(e)}`);
    if (!ok) process.exitCode = 1;
  }
};

async function main() {
  await client.connect();

  const created = await call<{ id: string; date: string; photoPath: string }>(ATTENDANCE_PATTERNS.CREATE, {
    employeeId: EMPLOYEE_ID,
    photoPath: '/uploads/test-photo.jpg',
    note: 'smoke test',
  });
  console.log('PASS [create]', created);
  if (!created?.id) {
    console.error('FAIL [create] no id returned');
    process.exitCode = 1;
    return;
  }

  const fetched = await call<{ id: string }>(ATTENDANCE_PATTERNS.GET, { id: created.id });
  console.log(fetched?.id === created.id ? 'PASS [get]' : 'FAIL [get]', fetched);

  const history = await call<{ items: unknown[]; total: number }>(ATTENDANCE_PATTERNS.MY_HISTORY, {
    employeeId: EMPLOYEE_ID,
    page: 1,
    limit: 10,
  });
  console.log('PASS [myHistory]', { total: history.total, items: history.items.length });

  const list = await call<{ items: unknown[]; total: number }>(ATTENDANCE_PATTERNS.LIST_ALL, {
    filters: { employeeId: EMPLOYEE_ID },
    page: 1,
    limit: 10,
  });
  console.log('PASS [listAll]', { total: list.total, items: list.items.length });

  await expectError('get-not-found', ATTENDANCE_PATTERNS.GET, { id: '00000000-0000-4000-8000-000000000000' }, 404);
  await expectError('create-no-photo', ATTENDANCE_PATTERNS.CREATE, { employeeId: EMPLOYEE_ID }, 422);
  await expectError('history-bad-range', ATTENDANCE_PATTERNS.MY_HISTORY, {
    employeeId: EMPLOYEE_ID,
    from: '2026-12-10',
    to: '2026-12-01',
  }, 422);

  client.close();
}

main().catch((err) => {
  console.error('SMOKE FAILED:', err);
  process.exit(1);
});
