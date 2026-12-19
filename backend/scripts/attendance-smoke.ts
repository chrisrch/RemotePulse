import 'reflect-metadata';
import { ClientProxy, ClientProxyFactory, Transport } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { ATTENDANCE_PATTERNS, EMPLOYEE_PATTERNS } from '@apps/shared';

const RUN_ID = Date.now().toString(36);
const TEST_EMAIL = `attendance.smoke.${RUN_ID}@absensi.test`;
const TEST_PASSWORD = 'smoke-secret-123';

const client: ClientProxy = ClientProxyFactory.create({
  transport: Transport.TCP,
  options: { host: '127.0.0.1', port: 4002 },
});

const employees: ClientProxy = ClientProxyFactory.create({
  transport: Transport.TCP,
  options: { host: '127.0.0.1', port: 4001 },
});

const callOn = <T>(proxy: ClientProxy, pattern: object, payload: unknown): Promise<T> =>
  firstValueFrom(proxy.send<T>(pattern, payload).pipe(timeout(10_000)));

const call = <T>(pattern: object, payload: unknown): Promise<T> => callOn<T>(client, pattern, payload);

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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  await Promise.all([client.connect(), employees.connect()]);

  const employee = await callOn<{ id: string }>(employees, EMPLOYEE_PATTERNS.CREATE, {
    email: TEST_EMAIL,
    fullName: 'Attendance Smoke',
    password: TEST_PASSWORD,
    role: 'EMPLOYEE',
  });
  const employeeId = employee.id;
  console.log(`PASS [create-employee] ${employeeId}`);

  try {
    const created = await call<{
      id: string;
      employeeId: string;
      date: string;
      clockInAt: string;
      updatedAt: string;
      photoPath: string;
      note: string | null;
      status: string;
    }>(ATTENDANCE_PATTERNS.CREATE, {
      employeeId,
      photoPath: '/uploads/test-photo.jpg',
      note: 'smoke test',
    });
    console.log('PASS [create]', created);
    if (!created?.id) {
      console.error('FAIL [create] no id returned');
      process.exitCode = 1;
      return;
    }

    await expectError('create-duplicate-same-day', ATTENDANCE_PATTERNS.CREATE, {
      employeeId,
      photoPath: '/uploads/duplicate-photo.jpg',
      note: 'second clock',
    }, 409);

    if (created.status !== 'PENDING') {
      console.error('FAIL [create-status-pending]', created.status);
      process.exitCode = 1;
    } else {
      console.log('PASS [create-status-pending]');
    }

    const fetched = await call<{ id: string; clockInAt: string; updatedAt: string }>(ATTENDANCE_PATTERNS.GET, {
      id: created.id,
    });
    console.log(fetched?.id === created.id ? 'PASS [get]' : 'FAIL [get]', fetched);

    await wait(20);
    const updated = await call<{
      id: string;
      clockInAt: string;
      updatedAt: string;
      photoPath: string;
      note: string | null;
    }>(ATTENDANCE_PATTERNS.UPDATE, {
      id: created.id,
      employeeId,
      note: 'updated note',
      photoPath: '/uploads/updated-photo.jpg',
    });
    const updateOk =
      updated?.note === 'updated note' &&
      updated?.photoPath === '/uploads/updated-photo.jpg' &&
      updated?.clockInAt === created.clockInAt &&
      new Date(updated.updatedAt).getTime() > new Date(created.clockInAt).getTime();
    console.log(updateOk ? 'PASS [update]' : 'FAIL [update]', updated);
    if (!updateOk) process.exitCode = 1;

    await expectError('update-empty', ATTENDANCE_PATTERNS.UPDATE, {
      id: created.id,
      employeeId,
    }, 422);

    await expectError('update-other-employee', ATTENDANCE_PATTERNS.UPDATE, {
      id: created.id,
      employeeId: '00000000-0000-4000-8000-000000000000',
      note: 'not mine',
    }, 403);

    await expectError('review-invalid-status', ATTENDANCE_PATTERNS.REVIEW, {
      id: created.id,
      status: 'PENDING',
      reviewerId: '11111111-1111-4111-8111-111111111111',
    }, 422);

    const reviewed = await call<{ status: string; reviewerId?: string; reviewedBy: string; reviewedAt: string; reviewNote: string | null }>(
      ATTENDANCE_PATTERNS.REVIEW,
      {
        id: created.id,
        status: 'REJECTED',
        reviewNote: 'Photo unclear, please retake',
        reviewerId: '11111111-1111-4111-8111-111111111111',
      },
    );
    const reviewOk =
      reviewed?.status === 'REJECTED' &&
      reviewed?.reviewedBy === '11111111-1111-4111-8111-111111111111' &&
      !!reviewed?.reviewedAt &&
      reviewed?.reviewNote === 'Photo unclear, please retake';
    console.log(reviewOk ? 'PASS [review-reject]' : 'FAIL [review-reject]', reviewed);
    if (!reviewOk) process.exitCode = 1;

    await expectError('review-already-rejected', ATTENDANCE_PATTERNS.REVIEW, {
      id: created.id,
      status: 'APPROVED',
      reviewerId: '11111111-1111-4111-8111-111111111111',
    }, 409);

    await wait(20);
    const resubmitted = await call<{ status: string; reviewedBy: string | null; reviewedAt: string | null; reviewNote: string | null; photoPath: string }>(
      ATTENDANCE_PATTERNS.UPDATE,
      {
        id: created.id,
        employeeId,
        photoPath: '/uploads/updated-photo.jpg',
      },
    );
    const resubmitOk =
      resubmitted?.status === 'PENDING' &&
      resubmitted?.reviewedBy === null &&
      resubmitted?.reviewedAt === null &&
      resubmitted?.reviewNote === null &&
      resubmitted?.photoPath === '/uploads/updated-photo.jpg';
    console.log(resubmitOk ? 'PASS [update-photo-resets-review]' : 'FAIL [update-photo-resets-review]', resubmitted);
    if (!resubmitOk) process.exitCode = 1;

    const approved = await call<{ status: string; reviewedBy: string }>(ATTENDANCE_PATTERNS.REVIEW, {
      id: created.id,
      status: 'APPROVED',
      reviewerId: '11111111-1111-4111-8111-111111111111',
    });
    const approveOk = approved?.status === 'APPROVED' && approved?.reviewedBy === '11111111-1111-4111-8111-111111111111';
    console.log(approveOk ? 'PASS [review-approve]' : 'FAIL [review-approve]', approved);
    if (!approveOk) process.exitCode = 1;

    await expectError('review-already-approved', ATTENDANCE_PATTERNS.REVIEW, {
      id: created.id,
      status: 'REJECTED',
      reviewerId: '11111111-1111-4111-8111-111111111111',
    }, 409);

    const history = await call<{ items: unknown[]; total: number }>(ATTENDANCE_PATTERNS.MY_HISTORY, {
      employeeId,
      page: 1,
      limit: 10,
    });
    console.log('PASS [myHistory]', { total: history.total, items: history.items.length });

    const list = await call<{ items: unknown[]; total: number }>(ATTENDANCE_PATTERNS.LIST_ALL, {
      filters: { employeeId },
      page: 1,
      limit: 10,
    });
    console.log('PASS [listAll]', { total: list.total, items: list.items.length });

    await expectError('get-not-found', ATTENDANCE_PATTERNS.GET, { id: '00000000-0000-4000-8000-000000000000' }, 404);
    await expectError('create-no-photo', ATTENDANCE_PATTERNS.CREATE, { employeeId }, 422);
    await expectError('history-bad-range', ATTENDANCE_PATTERNS.MY_HISTORY, {
      employeeId,
      from: '2026-12-10',
      to: '2026-12-01',
    }, 422);
  } finally {
    try {
      await callOn(employees, EMPLOYEE_PATTERNS.DELETE, { id: employeeId });
      console.log('PASS [cleanup-employee]');
    } catch (err) {
      console.error('FAIL [cleanup-employee]', (err as Error).message);
      process.exitCode = 1;
    }
    client.close();
    employees.close();
  }
}

main().catch((err) => {
  console.error('SMOKE FAILED:', err);
  process.exit(1);
});
