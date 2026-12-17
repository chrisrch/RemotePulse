import 'reflect-metadata';
import { ClientProxy, ClientProxyFactory, Transport } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { AUTH_PATTERNS, EMPLOYEE_PATTERNS } from '@apps/shared';

const HOST = process.env.EMPLOYEE_HOST ?? '127.0.0.1';
const PORT = Number(process.env.EMPLOYEE_TCP_PORT ?? '4001');
const ADMIN_ID = process.env.TEST_ADMIN_ID ?? '11111111-1111-4111-8111-111111111111';
const RUN_ID = Date.now().toString(36);
const TEST_EMAIL = `smoke.${RUN_ID}@absensi.test`;
const TEST_PASSWORD = 'smoke-secret-123';

const client: ClientProxy = ClientProxyFactory.create({
  transport: Transport.TCP,
  options: { host: HOST, port: PORT },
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

const check = (label: string, ok: boolean, data?: unknown) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${label}]`, data ?? '');
  if (!ok) process.exitCode = 1;
};

interface EmployeeDto {
  id: string;
  email: string;
  fullName: string;
  role: string;
  jobTitle: string | null;
  department: string | null;
  active: boolean;
}

interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

async function main() {
  await client.connect();

  // ---- validation / duplicate errors on create ----
  await expectError('create-bad-email', EMPLOYEE_PATTERNS.CREATE, {
    email: 'not-an-email',
    fullName: 'Bad Email',
    password: 'secret123',
    role: 'EMPLOYEE',
  }, 422);
  await expectError('create-short-password', EMPLOYEE_PATTERNS.CREATE, {
    email: `short.${RUN_ID}@absensi.test`,
    fullName: 'Short Password',
    password: '123',
    role: 'EMPLOYEE',
  }, 422);

  // ---- create ----
  const created = await call<EmployeeDto>(EMPLOYEE_PATTERNS.CREATE, {
    email: TEST_EMAIL,
    fullName: 'Smoke Tester',
    password: TEST_PASSWORD,
    role: 'EMPLOYEE',
    jobTitle: 'QA Engineer',
    department: 'Engineering',
  });
  check('create', !!created?.id && created.email === TEST_EMAIL, created);

  await expectError('create-duplicate-email', EMPLOYEE_PATTERNS.CREATE, {
    email: TEST_EMAIL,
    fullName: 'Duplicate',
    password: 'secret123',
    role: 'EMPLOYEE',
  }, 409);

  // ---- login ----
  const loggedIn = await call<AuthUserDto>(AUTH_PATTERNS.LOGIN, {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  check('login-valid', loggedIn?.id === created.id && loggedIn.role === 'EMPLOYEE', loggedIn);

  await expectError('login-wrong-password', AUTH_PATTERNS.LOGIN, {
    email: TEST_EMAIL,
    password: 'wrong-password',
  }, 401);
  await expectError('login-unknown-email', AUTH_PATTERNS.LOGIN, {
    email: `nobody.${RUN_ID}@absensi.test`,
    password: TEST_PASSWORD,
  }, 401);

  // ---- read ----
  const fetched = await call<EmployeeDto>(EMPLOYEE_PATTERNS.GET, { id: created.id });
  check('get', fetched?.id === created.id && fetched.jobTitle === 'QA Engineer', fetched);
  await expectError('get-not-found', EMPLOYEE_PATTERNS.GET, {
    id: '00000000-0000-4000-8000-000000000000',
  }, 404);

  const lookup = await call<{ id: string; fullName: string; email: string }[]>(EMPLOYEE_PATTERNS.LOOKUP, {
    ids: [created.id, '00000000-0000-4000-8000-000000000000'],
  });
  check('lookup', Array.isArray(lookup) && lookup.length === 1 && lookup[0].email === TEST_EMAIL, lookup);

  const listAll = await call<{ items: EmployeeDto[]; total: number; page: number; limit: number }>(
    EMPLOYEE_PATTERNS.LIST,
    { page: 1, limit: 10 },
  );
  check('list', listAll.total >= 1 && listAll.items.length >= 1, { total: listAll.total, page: listAll.page });

  const listSearch = await call<{ items: EmployeeDto[]; total: number }>(EMPLOYEE_PATTERNS.LIST, {
    search: TEST_EMAIL,
    page: 1,
    limit: 10,
  });
  check('list-search', listSearch.total === 1 && listSearch.items[0]?.id === created.id, {
    total: listSearch.total,
    items: listSearch.items.length,
  });

  // ---- update ----
  const updated = await call<EmployeeDto>(EMPLOYEE_PATTERNS.UPDATE, {
    id: created.id,
    dto: { fullName: 'Smoke Tester Updated', jobTitle: 'Senior QA', department: 'Quality' },
  });
  check(
    'update',
    updated?.fullName === 'Smoke Tester Updated' && updated.jobTitle === 'Senior QA' && updated.department === 'Quality',
    updated,
  );
  await expectError('update-not-found', EMPLOYEE_PATTERNS.UPDATE, {
    id: '00000000-0000-4000-8000-000000000000',
    dto: { fullName: 'Ghost' },
  }, 404);

  // ---- deactivate blocks login, reactivate restores ----
  await call<EmployeeDto>(EMPLOYEE_PATTERNS.UPDATE, { id: created.id, dto: { active: false } });
  await expectError('login-deactivated', AUTH_PATTERNS.LOGIN, {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  }, 401);
  await call<EmployeeDto>(EMPLOYEE_PATTERNS.UPDATE, { id: created.id, dto: { active: true } });

  // ---- ADMIN_HRD protections ----
  await expectError('demote-admin', EMPLOYEE_PATTERNS.UPDATE, {
    id: ADMIN_ID,
    dto: { role: 'EMPLOYEE' },
  }, 403);
  await expectError('deactivate-admin', EMPLOYEE_PATTERNS.UPDATE, {
    id: ADMIN_ID,
    dto: { active: false },
  }, 403);
  await expectError('delete-admin', EMPLOYEE_PATTERNS.DELETE, { id: ADMIN_ID }, 403);

  // ---- delete ----
  const deleted = await call<{ deleted: boolean }>(EMPLOYEE_PATTERNS.DELETE, { id: created.id });
  check('delete', deleted?.deleted === true, deleted);
  await expectError('get-after-delete', EMPLOYEE_PATTERNS.GET, { id: created.id }, 404);

  client.close();
}

main().catch((err) => {
  console.error('SMOKE FAILED:', err);
  process.exit(1);
});
