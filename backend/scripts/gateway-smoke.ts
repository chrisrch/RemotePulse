const ORIGIN = process.env.GATEWAY_ORIGIN ?? 'http://127.0.0.1:3000';
const BASE = `${ORIGIN}/api`;
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL ?? 'hrd@absensi.test';
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD ?? 'password123';
const SUPERVISOR_EMAIL = process.env.TEST_SUPERVISOR_EMAIL ?? 'supervisor@absensi.test';
const SUPERVISOR_PASSWORD = process.env.TEST_SUPERVISOR_PASSWORD ?? 'password123';
const RUN_ID = Date.now().toString(36);
const TEST_EMAIL = `gateway.${RUN_ID}@absensi.test`;
const TEST_SUPERVISOR_EMAIL = `gateway.supervisor.${RUN_ID}@absensi.test`;
const TEST_ADMIN_HRD_EMAIL = `gateway.admin.${RUN_ID}@absensi.test`;
const TEST_PASSWORD = 'smoke-secret-123';

// 1x1 transparent PNG
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface ApiResult<T = any> {
  status: number;
  data: T;
}

let failures = 0;

async function request<T = any>(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; form?: FormData } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // non-json (e.g. file download)
  }
  return { status: res.status, data: data as T };
}

function check(label: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${label}]`, detail === undefined ? '' : detail);
  if (!ok) failures++;
}

function expectStatus(label: string, res: ApiResult, expected: number) {
  check(label, res.status === expected, { status: res.status, data: typeof res.data === 'object' ? res.data : String(res.data).slice(0, 80) });
}

function pngForm(note?: string, withFile = true, mime = 'image/png'): FormData {
  const form = new FormData();
  if (withFile) {
    form.append('photo', new Blob([PNG_1X1], { type: mime }), 'proof.png');
  }
  if (note !== undefined) form.append('note', note);
  return form;
}

async function main() {
  // ---- health ----
  const health = await request('GET', '/health');
  expectStatus('health-public', health, 200);
  check('health-body', health.data?.service === 'api-gateway');

  // ---- auth errors ----
  expectStatus('login-wrong-password', await request('POST', '/auth/login', {
    body: { email: ADMIN_EMAIL, password: 'wrong-password' },
  }), 401);
  expectStatus('login-invalid-body', await request('POST', '/auth/login', {
    body: { email: 'not-an-email' },
  }), 400);

  // ---- admin login ----
  const adminLogin = await request('POST', '/auth/login', {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expectStatus('login-admin', adminLogin, 200);
  const adminToken: string = adminLogin.data?.accessToken;
  // Live admin id: SQL seeds use a fixed UUID, Mongo seeds use ObjectIds.
  const adminId: string = adminLogin.data?.user?.id;
  check('login-admin-token-role', !!adminToken && adminLogin.data?.user?.role === 'ADMIN_HRD', adminLogin.data?.user);
  if (!adminToken) throw new Error('Admin login failed; cannot continue');

  // ---- supervisor login ----
  const supervisorLogin = await request('POST', '/auth/login', {
    body: { email: SUPERVISOR_EMAIL, password: SUPERVISOR_PASSWORD },
  });
  expectStatus('login-supervisor', supervisorLogin, 200);
  const supervisorToken: string = supervisorLogin.data?.accessToken;
  check('login-supervisor-role', !!supervisorToken && supervisorLogin.data?.user?.role === 'SUPERVISOR', supervisorLogin.data?.user);
  if (!supervisorToken) throw new Error('Supervisor login failed; cannot continue');

  // ---- guards ----
  expectStatus('employees-no-token', await request('GET', '/employees'), 401);
  expectStatus('employees-list-supervisor', await request('GET', '/employees', { token: supervisorToken }), 200);

  // ---- employee CRUD via admin ----
  expectStatus('employee-create-invalid', await request('POST', '/employees', {
    token: adminToken,
    body: { email: 'bad-email', fullName: 'X', password: '123', role: 'EMPLOYEE' },
  }), 400);

  const created = await request('POST', '/employees', {
    token: adminToken,
    body: {
      email: TEST_EMAIL,
      fullName: 'Gateway Smoke',
      password: TEST_PASSWORD,
      role: 'EMPLOYEE',
      jobTitle: 'QA',
      department: 'Engineering',
    },
  });
  expectStatus('employee-create', created, 201);
  const employeeId: string = created.data?.id;
  check('employee-create-body', !!employeeId && created.data?.email === TEST_EMAIL, { id: employeeId });

  expectStatus('employee-create-duplicate', await request('POST', '/employees', {
    token: adminToken,
    body: { email: TEST_EMAIL, fullName: 'Dup', password: TEST_PASSWORD, role: 'EMPLOYEE' },
  }), 409);

  // ---- supervisor-only account rules ----
  expectStatus('supervisor-create-by-admin-forbidden', await request('POST', '/employees', {
    token: adminToken,
    body: { email: TEST_SUPERVISOR_EMAIL, fullName: 'Temp Supervisor', password: TEST_PASSWORD, role: 'SUPERVISOR' },
  }), 403);

  const tempSupervisor = await request('POST', '/employees', {
    token: supervisorToken,
    body: { email: TEST_SUPERVISOR_EMAIL, fullName: 'Temp Supervisor', password: TEST_PASSWORD, role: 'SUPERVISOR' },
  });
  expectStatus('supervisor-create-by-supervisor', tempSupervisor, 201);
  const tempSupervisorId: string = tempSupervisor.data?.id;
  check('supervisor-create-body', !!tempSupervisorId && tempSupervisor.data?.role === 'SUPERVISOR');

  if (tempSupervisorId) {
    expectStatus('supervisor-delete-by-admin-forbidden', await request('DELETE', `/employees/${tempSupervisorId}`, {
      token: adminToken,
    }), 403);
    expectStatus('supervisor-update-by-admin-forbidden', await request('PATCH', `/employees/${tempSupervisorId}`, {
      token: adminToken,
      body: { jobTitle: 'Hacked' },
    }), 403);
    expectStatus('supervisor-delete-by-supervisor', await request('DELETE', `/employees/${tempSupervisorId}`, {
      token: supervisorToken,
    }), 200);
  }

  expectStatus('admin-create-admin-forbidden', await request('POST', '/employees', {
    token: adminToken,
    body: { email: TEST_ADMIN_HRD_EMAIL, fullName: 'Temp Admin', password: TEST_PASSWORD, role: 'ADMIN_HRD' },
  }), 403);
  const tempAdmin = await request('POST', '/employees', {
    token: supervisorToken,
    body: { email: TEST_ADMIN_HRD_EMAIL, fullName: 'Temp Admin', password: TEST_PASSWORD, role: 'ADMIN_HRD' },
  });
  expectStatus('supervisor-create-admin', tempAdmin, 201);
  const tempAdminId: string = tempAdmin.data?.id;

  if (tempAdminId) {
    expectStatus('admin-delete-admin-forbidden', await request('DELETE', `/employees/${tempAdminId}`, {
      token: adminToken,
    }), 403);
    expectStatus('admin-update-admin-by-admin-forbidden', await request('PATCH', `/employees/${tempAdminId}`, {
      token: adminToken,
      body: { fullName: 'Hacked Admin' },
    }), 403);
    expectStatus('admin-delete-admin-by-supervisor', await request('DELETE', `/employees/${tempAdminId}`, {
      token: supervisorToken,
    }), 200);
  }


  const patched = await request('PATCH', `/employees/${employeeId}`, {
    token: adminToken,
    body: { jobTitle: 'Senior QA', department: 'Quality' },
  });
  expectStatus('employee-update', patched, 200);
  check('employee-update-body', patched.data?.jobTitle === 'Senior QA', { jobTitle: patched.data?.jobTitle });

  // HRD can change name/email; role and password are locked
  expectStatus('employee-update-role-forbidden', await request('PATCH', `/employees/${employeeId}`, {
    token: adminToken,
    body: { role: 'ADMIN_HRD' },
  }), 400);
  expectStatus('employee-update-password-forbidden', await request('PATCH', `/employees/${employeeId}`, {
    token: adminToken,
    body: { password: 'hacked-password' },
  }), 400);
  const identityUpdated = await request('PATCH', `/employees/${employeeId}`, {
    token: adminToken,
    body: { fullName: 'Gateway Smoke HRD Edit', email: `hrdedit.${RUN_ID}@absensi.test` },
  });
  expectStatus('employee-update-name-email', identityUpdated, 200);
  check(
    'employee-update-name-email-body',
    identityUpdated.data?.fullName === 'Gateway Smoke HRD Edit' &&
      identityUpdated.data?.email === `hrdedit.${RUN_ID}@absensi.test` &&
      identityUpdated.data?.role === 'EMPLOYEE',
    { fullName: identityUpdated.data?.fullName, email: identityUpdated.data?.email, role: identityUpdated.data?.role },
  );

  const list = await request('GET', `/employees?search=${encodeURIComponent(`hrdedit.${RUN_ID}@absensi.test`)}&page=1&limit=10`, { token: adminToken });
  expectStatus('employee-list-search', list, 200);
  check('employee-list-search-body', list.data?.total === 1 && list.data?.items?.[0]?.id === employeeId, { total: list.data?.total });

  const got = await request('GET', `/employees/${employeeId}`, { token: adminToken });
  expectStatus('employee-get', got, 200);
  check('employee-get-body', got.data?.id === employeeId);

  expectStatus('employee-get-not-found', await request('GET', '/employees/00000000-0000-4000-8000-000000000000', {
    token: adminToken,
  }), 404);

  // ---- employee login + role guard ----
  const empEmail = `hrdedit.${RUN_ID}@absensi.test`;
  const empLogin = await request('POST', '/auth/login', { body: { email: empEmail, password: TEST_PASSWORD } });
  expectStatus('login-employee', empLogin, 200);
  let empToken: string = empLogin.data?.accessToken;
  check('login-employee-role', !!empToken && empLogin.data?.user?.role === 'EMPLOYEE');
  if (!empToken) throw new Error('Employee login failed; cannot continue');

  expectStatus('employees-forbidden-for-employee', await request('GET', '/employees', { token: empToken }), 403);

  // ---- owner profile: password only (name/email are HRD-managed) ----
  expectStatus('profile-get-employee', await request('GET', '/profile', { token: empToken }), 200);
  const supSelfEdit = await request('PATCH', '/profile', {
    token: supervisorToken,
    body: { fullName: 'Joni Supervisor Edited' },
  });
  expectStatus('profile-supervisor-name-self-edit', supSelfEdit, 200);
  check('profile-supervisor-name-self-edit-body', supSelfEdit.data?.user?.fullName === 'Joni Supervisor Edited');
  const supRestore = await request('PATCH', '/profile', {
    token: supervisorToken,
    body: { fullName: 'Joni Supervisor' },
  });
  expectStatus('profile-supervisor-name-restore', supRestore, 200);

  expectStatus('profile-update-email-forbidden', await request('PATCH', '/profile', {
    token: empToken,
    body: { email: `self.${RUN_ID}@absensi.test`, currentPassword: TEST_PASSWORD },
  }), 403);
  expectStatus('profile-update-name-forbidden', await request('PATCH', '/profile', {
    token: empToken,
    body: { fullName: 'Self Renamed', currentPassword: TEST_PASSWORD },
  }), 403);
  expectStatus('profile-update-no-current-password', await request('PATCH', '/profile', {
    token: empToken,
    body: { newPassword: 'another-secret-789' },
  }), 422);
  expectStatus('profile-update-wrong-current-password', await request('PATCH', '/profile', {
    token: empToken,
    body: { currentPassword: 'wrong-password', newPassword: 'another-secret-789' },
  }), 401);

  const newPassword = 'new-smoke-secret-456';
  const profileUpdated = await request('PATCH', '/profile', {
    token: empToken,
    body: { currentPassword: TEST_PASSWORD, newPassword },
  });
  expectStatus('profile-update-password', profileUpdated, 200);
  check(
    'profile-update-body',
    profileUpdated.data?.user?.email === empEmail &&
      profileUpdated.data?.user?.fullName === 'Gateway Smoke HRD Edit' &&
      !!profileUpdated.data?.accessToken,
    { email: profileUpdated.data?.user?.email, fullName: profileUpdated.data?.user?.fullName },
  );
  expectStatus('login-old-credentials-fail', await request('POST', '/auth/login', {
    body: { email: empEmail, password: TEST_PASSWORD },
  }), 401);
  const relogin = await request('POST', '/auth/login', {
    body: { email: empEmail, password: newPassword },
  });
  expectStatus('login-new-credentials', relogin, 200);
  expectStatus('profile-get-admin-own', await request('GET', '/profile', { token: adminToken }), 200);

  // ---- attendance clock-in (multipart) ----
  expectStatus('attendance-clockin-no-photo', await request('POST', '/attendance', {
    token: empToken,
    form: pngForm('no file here', false),
  }), 400);

  expectStatus('attendance-clockin-bad-mime', await request('POST', '/attendance', {
    token: empToken,
    form: pngForm(undefined, true, 'text/plain'),
  }), 400);

  expectStatus('attendance-clockin-admin-forbidden', await request('POST', '/attendance', {
    token: adminToken,
    form: pngForm('admin trying to clock in'),
  }), 403);

  expectStatus('attendance-clockin-supervisor-forbidden', await request('POST', '/attendance', {
    token: supervisorToken,
    form: pngForm('supervisor trying to clock in'),
  }), 403);

  const clockIn = await request('POST', '/attendance', {
    token: empToken,
    form: pngForm('gateway smoke clock-in'),
  });
  expectStatus('attendance-clockin', clockIn, 201);
  const attendanceId: string = clockIn.data?.id;
  const photoPath: string = clockIn.data?.photoPath;
  check(
    'attendance-clockin-body',
    !!attendanceId &&
      !!photoPath &&
      clockIn.data?.note === 'gateway smoke clock-in' &&
      clockIn.data?.updatedAt === clockIn.data?.clockInAt,
    { id: attendanceId, photoPath, clockInAt: clockIn.data?.clockInAt, updatedAt: clockIn.data?.updatedAt },
  );

  expectStatus('attendance-clockin-duplicate-same-day', await request('POST', '/attendance', {
    token: empToken,
    form: pngForm('second clock-in same day'),
  }), 409);

  // ---- photo serving ----
  if (photoPath) {
    const photoRes = await fetch(`${ORIGIN}/api${photoPath}`);
    const contentType = photoRes.headers.get('content-type') ?? '';
    const bytes = Buffer.from(await photoRes.arrayBuffer());
    check('photo-served', photoRes.status === 200 && contentType.startsWith('image/jpeg') && bytes.length > 0, {
      status: photoRes.status,
      contentType,
      bytes: bytes.length,
    });
  }
  expectStatus('photo-not-found', await request('GET', '/uploads/does-not-exist.png'), 404);

  // thumbnails for list views must be much smaller than the full photo
  if (photoPath) {
    const thumbRes = await fetch(`${ORIGIN}/api${photoPath}?size=thumb`);
    const thumbBytes = Buffer.from(await thumbRes.arrayBuffer());
    const fullRes = await fetch(`${ORIGIN}/api${photoPath}`);
    const fullBytes = Buffer.from(await fullRes.arrayBuffer());
    check(
      'photo-thumbnail',
      thumbRes.status === 200 &&
        (thumbRes.headers.get('content-type') ?? '').startsWith('image/jpeg') &&
        thumbBytes.length > 0 &&
        thumbBytes.length <= fullBytes.length,
      { thumb: thumbBytes.length, full: fullBytes.length },
    );
  }

  // ---- employee updates own note/photo; clockInAt stays, updatedAt changes ----
  await new Promise((resolve) => setTimeout(resolve, 25));
  expectStatus('attendance-update-empty', await request('PATCH', `/attendance/${attendanceId}`, {
    token: empToken,
    form: new FormData(),
  }), 400);
  expectStatus('attendance-update-admin-forbidden', await request('PATCH', `/attendance/${attendanceId}`, {
    token: adminToken,
    form: pngForm('admin trying to update'),
  }), 403);

  const updatedAttendance = await request('PATCH', `/attendance/${attendanceId}`, {
    token: empToken,
    form: pngForm('updated via gateway'),
  });
  expectStatus('attendance-update-photo-note', updatedAttendance, 200);
  const updatedPhotoPath: string = updatedAttendance.data?.photoPath;
  const updateOk =
    updatedAttendance.data?.note === 'updated via gateway' &&
    !!updatedPhotoPath &&
    updatedPhotoPath !== photoPath &&
    updatedAttendance.data?.clockInAt === clockIn.data?.clockInAt &&
    new Date(updatedAttendance.data?.updatedAt).getTime() > new Date(clockIn.data?.updatedAt).getTime();
  check('attendance-update-body', updateOk, {
    note: updatedAttendance.data?.note,
    photoPath: updatedPhotoPath,
    clockInAt: updatedAttendance.data?.clockInAt,
    updatedAt: updatedAttendance.data?.updatedAt,
  });

  if (updatedPhotoPath) {
    const newPhotoRes = await fetch(`${ORIGIN}/api${updatedPhotoPath}`);
    const contentType = newPhotoRes.headers.get('content-type') ?? '';
    const bytes = Buffer.from(await newPhotoRes.arrayBuffer());
    check('updated-photo-served', newPhotoRes.status === 200 && contentType.startsWith('image/jpeg') && bytes.length > 0, {
      status: newPhotoRes.status,
      contentType,
      bytes: bytes.length,
    });
  }

  const noteOnlyForm = new FormData();
  noteOnlyForm.append('note', 'note only update');
  const noteUpdated = await request('PATCH', `/attendance/${attendanceId}`, {
    token: empToken,
    form: noteOnlyForm,
  });
  expectStatus('attendance-update-note-only', noteUpdated, 200);
  check(
    'attendance-update-note-only-body',
    noteUpdated.data?.note === 'note only update' &&
      noteUpdated.data?.photoPath === updatedPhotoPath &&
      noteUpdated.data?.clockInAt === clockIn.data?.clockInAt,
    { note: noteUpdated.data?.note, photoPath: noteUpdated.data?.photoPath },
  );

  // duplicate still blocked after update
  expectStatus('attendance-clockin-duplicate-after-update', await request('POST', '/attendance', {
    token: empToken,
    form: pngForm('third clock-in same day'),
  }), 409);

  // ---- attendance queries ----
  const me = await request('GET', '/attendance/me?page=1&limit=10', { token: empToken });
  expectStatus('attendance-me', me, 200);
  check('attendance-me-body', Array.isArray(me.data?.items) && me.data.items.some((i: { id: string }) => i.id === attendanceId), {
    total: me.data?.total,
  });

  expectStatus('attendance-me-bad-date', await request('GET', '/attendance/me?from=10-12-2026', { token: empToken }), 400);
  expectStatus('attendance-me-bad-range', await request('GET', '/attendance/me?from=2026-12-10&to=2026-12-01', { token: empToken }), 422);

  const all = await request('GET', `/attendance?employeeId=${employeeId}&page=1&limit=10`, { token: adminToken });
  expectStatus('attendance-list-admin', all, 200);
  check('attendance-list-admin-body', Array.isArray(all.data?.items) && all.data.items.some((i: { id: string }) => i.id === attendanceId), {
    total: all.data?.total,
  });

  const allSupervisor = await request('GET', `/attendance?employeeId=${employeeId}&page=1&limit=10`, { token: supervisorToken });
  expectStatus('attendance-list-supervisor', allSupervisor, 200);
  check('attendance-list-supervisor-body', allSupervisor.data?.total >= 1);

  const search = await request('GET', `/attendance?search=${encodeURIComponent(empEmail)}&page=1&limit=10`, { token: adminToken });
  expectStatus('attendance-list-search', search, 200);
  check('attendance-list-search-body', search.data?.total >= 1 && search.data?.items?.some((i: { id: string }) => i.id === attendanceId), {
    total: search.data?.total,
  });

  const byId = await request('GET', `/attendance/${attendanceId}`, { token: adminToken });
  expectStatus('attendance-get-admin', byId, 200);
  check(
    'attendance-get-admin-body',
    byId.data?.id === attendanceId &&
      byId.data?.note === 'note only update' &&
      byId.data?.clockInAt === clockIn.data?.clockInAt &&
      byId.data?.updatedAt === noteUpdated.data?.updatedAt &&
      new Date(byId.data?.updatedAt).getTime() > new Date(byId.data?.clockInAt).getTime(),
    { clockInAt: byId.data?.clockInAt, updatedAt: byId.data?.updatedAt, note: byId.data?.note },
  );
  expectStatus('attendance-get-not-found', await request('GET', '/attendance/00000000-0000-4000-8000-000000000000', {
    token: adminToken,
  }), 404);

  expectStatus('attendance-list-employee-forbidden', await request('GET', '/attendance', { token: empToken }), 403);
  expectStatus('attendance-me-admin-forbidden', await request('GET', '/attendance/me', { token: adminToken }), 403);

  // ---- review workflow ----
  check('attendance-initial-pending', clockIn.data?.status === 'PENDING', { status: clockIn.data?.status });
  expectStatus('attendance-review-invalid-status', await request('POST', `/attendance/${attendanceId}/review`, {
    token: adminToken,
    body: { status: 'PENDING' },
  }), 400);
  expectStatus('attendance-review-supervisor-forbidden', await request('POST', `/attendance/${attendanceId}/review`, {
    token: supervisorToken,
    body: { status: 'APPROVED' },
  }), 403);
  expectStatus('attendance-review-employee-forbidden', await request('POST', `/attendance/${attendanceId}/review`, {
    token: empToken,
    body: { status: 'APPROVED' },
  }), 403);

  const rejected = await request('POST', `/attendance/${attendanceId}/review`, {
    token: adminToken,
    body: { status: 'REJECTED', reviewNote: 'Photo unclear — retake' },
  });
  expectStatus('attendance-review-reject', rejected, 200);
  check(
    'attendance-review-reject-body',
    rejected.data?.status === 'REJECTED' &&
      rejected.data?.reviewedBy === adminId &&
      !!rejected.data?.reviewedAt &&
      rejected.data?.reviewNote === 'Photo unclear — retake',
    { status: rejected.data?.status, reviewedBy: rejected.data?.reviewedBy, reviewNote: rejected.data?.reviewNote },
  );

  // Already reviewed (REJECTED) → cannot review again until employee replaces photo
  expectStatus('attendance-review-already-rejected', await request('POST', `/attendance/${attendanceId}/review`, {
    token: adminToken,
    body: { status: 'APPROVED' },
  }), 409);

  const rejectedFilter = await request('GET', `/attendance?employeeId=${employeeId}&status=REJECTED`, { token: adminToken });
  expectStatus('attendance-filter-rejected', rejectedFilter, 200);
  check('attendance-filter-rejected-body', rejectedFilter.data?.total >= 1 && rejectedFilter.data?.items?.[0]?.status === 'REJECTED');

  const pendingFilter = await request('GET', `/attendance?employeeId=${employeeId}&status=PENDING`, { token: adminToken });
  expectStatus('attendance-filter-pending', pendingFilter, 200);
  check('attendance-filter-pending-body', pendingFilter.data?.total === 0, { total: pendingFilter.data?.total });

  // Employee replaces photo → resets to PENDING
  const replaced = await request('PATCH', `/attendance/${attendanceId}`, {
    token: empToken,
    form: pngForm('retaken proof'),
  });
  expectStatus('attendance-replace-rejected-photo', replaced, 200);
  check(
    'attendance-replace-rejected-photo-body',
    replaced.data?.status === 'PENDING' &&
      replaced.data?.reviewedBy === null &&
      replaced.data?.reviewedAt === null &&
      replaced.data?.reviewNote === null &&
      replaced.data?.note === 'retaken proof',
    { status: replaced.data?.status, note: replaced.data?.note },
  );

  const approved = await request('POST', `/attendance/${attendanceId}/review`, {
    token: adminToken,
    body: { status: 'APPROVED' },
  });
  expectStatus('attendance-review-approve', approved, 200);
  check('attendance-review-approve-body', approved.data?.status === 'APPROVED' && approved.data?.reviewNote === null, {
    status: approved.data?.status,
  });

  // Already APPROVED → cannot review again
  expectStatus('attendance-review-already-approved', await request('POST', `/attendance/${attendanceId}/review`, {
    token: adminToken,
    body: { status: 'REJECTED', reviewNote: 'try again' },
  }), 409);

  const approvedFilter = await request('GET', `/attendance?employeeId=${employeeId}&status=APPROVED`, { token: adminToken });
  expectStatus('attendance-filter-approved', approvedFilter, 200);
  check('attendance-filter-approved-body', approvedFilter.data?.total >= 1 && approvedFilter.data?.items?.[0]?.status === 'APPROVED');

  // ---- cleanup ----
  expectStatus('employee-delete-protect-admin', await request('DELETE', `/employees/${adminId}`, {
    token: adminToken,
  }), 403);
  const removed = await request('DELETE', `/employees/${employeeId}`, { token: adminToken });
  expectStatus('employee-delete-smoke-user', removed, 200);
  expectStatus('employee-get-after-delete', await request('GET', `/employees/${employeeId}`, { token: adminToken }), 404);

  // ---- audit trail ----
  // Wait for gateway audit spool flush (500ms interval) to employee-service.
  let auditList: ApiResult | null = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    auditList = await request('GET', '/audit?page=1&limit=100', { token: supervisorToken });
    const items: Array<{ action?: string; actorEmail?: string; targetId?: string }> = auditList.data?.items ?? [];
    // Match on this run's ids: re-runs leave rows behind with the same actor
    // emails, so actor-based checks would break the loop before this run flushes.
    if (
      items.some((i) => i.action === 'attendance.review' && i.targetId === attendanceId) &&
      items.some((i) => i.action === 'attendance.clockIn' && i.actorEmail === empEmail) &&
      items.some((i) => i.action === 'employee.create' && i.targetId === employeeId) &&
      items.some((i) => i.action === 'employee.delete' && i.targetId === employeeId)
    ) {
      break;
    }
  }
  expectStatus('audit-list-supervisor', auditList ?? { status: 0, data: null }, 200);
  const auditItems: Array<{
    action?: string;
    actorEmail?: string;
    actorRole?: string;
    outcome?: string;
    targetId?: string | null;
    targetEmail?: string | null;
    traceId?: string;
  }> = auditList?.data?.items ?? [];
  check('audit-has-login', auditItems.some((i) => i.action === 'auth.login' && i.actorEmail === ADMIN_EMAIL && i.outcome === 'success'));
  check(
    'audit-has-failed-login',
    auditItems.some((i) => i.action === 'auth.login' && i.actorEmail === ADMIN_EMAIL && i.outcome === 'failure'),
  );
  check('audit-has-employee-create', auditItems.some((i) => i.action === 'employee.create' && i.actorEmail === ADMIN_EMAIL));
  check('audit-has-employee-update', auditItems.some((i) => i.action === 'employee.update' && i.targetId === employeeId));
  check('audit-has-employee-delete', auditItems.some((i) => i.action === 'employee.delete' && i.targetId === employeeId));
  check('audit-has-clockin', auditItems.some((i) => i.action === 'attendance.clockIn' && i.actorEmail === empEmail));
  check('audit-has-profile-update', auditItems.some((i) => i.action === 'profile.update' && i.outcome === 'success'));
  check('audit-has-profile-update-failure', auditItems.some((i) => i.action === 'profile.update' && i.outcome === 'failure'));
  check(
    'audit-has-attendance-update',
    auditItems.some((i) => i.action === 'attendance.update' && i.targetId === attendanceId),
  );
  check(
    'audit-has-attendance-review',
    auditItems.some(
      (i) =>
        i.action === 'attendance.review' &&
        i.actorEmail === ADMIN_EMAIL &&
        i.targetId === attendanceId &&
        i.outcome === 'success',
    ),
  );
  check(
    'audit-has-failed-review',
    auditItems.some((i) => i.action === 'attendance.review' && i.outcome === 'failure'),
  );
  check('audit-trace-uuid', auditItems.every((i) => !i.traceId || /^[0-9a-f-]{36}$/i.test(i.traceId)));
  check(
    'audit-target-email-employee-create',
    auditItems.some((i) => i.action === 'employee.create' && !!i.targetEmail && i.targetEmail.includes('@')),
    auditItems.filter((i) => i.action === 'employee.create').map((i) => i.targetEmail),
  );
  check(
    'audit-target-email-employee-update',
    auditItems.some((i) => i.action === 'employee.update' && !!i.targetEmail && i.targetEmail.includes('@')),
    auditItems.filter((i) => i.action === 'employee.update').map((i) => i.targetEmail),
  );
  check(
    'audit-target-email-employee-delete',
    auditItems.some((i) => i.action === 'employee.delete' && !!i.targetEmail && i.targetEmail.includes('@')),
    auditItems.filter((i) => i.action === 'employee.delete').map((i) => i.targetEmail),
  );
  check(
    'audit-target-email-clockin',
    auditItems.some((i) => i.action === 'attendance.clockIn' && i.targetEmail === empEmail),
    auditItems.filter((i) => i.action === 'attendance.clockIn').map((i) => i.targetEmail),
  );
  check(
    'audit-target-email-review',
    auditItems.some((i) => i.action === 'attendance.review' && i.targetEmail === empEmail),
    auditItems.filter((i) => i.action === 'attendance.review').map((i) => i.targetEmail),
  );

  const auditFiltered = await request('GET', '/audit?action=attendance.review&page=1&limit=10', { token: supervisorToken });
  expectStatus('audit-filter-action', auditFiltered, 200);
  check(
    'audit-filter-action-body',
    (auditFiltered.data?.total ?? 0) >= 1 &&
      (auditFiltered.data?.items ?? []).every((i: { action?: string }) => i.action === 'attendance.review'),
  );

  const auditEmployeeForbidden = await request('GET', '/audit', { token: empToken });
  expectStatus('audit-employee-forbidden', auditEmployeeForbidden, 403);
  const auditAdminForbidden = await request('GET', '/audit', { token: adminToken });
  expectStatus('audit-admin-forbidden', auditAdminForbidden, 403);

  if (failures > 0) {
    console.error(`\nGATEWAY SMOKE FAILED: ${failures} check(s) failed`);
    process.exit(1);
  }
  console.log('\nGATEWAY SMOKE OK');
}

main().catch((err) => {
  console.error('GATEWAY SMOKE FAILED:', err);
  process.exit(1);
});
