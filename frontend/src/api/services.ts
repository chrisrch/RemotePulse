import { api } from './axios';
import type {
  Attendance,
  AttendanceStatus,
  AuditEvent,
  Employee,
  EmployeePayload,
  EmployeeUpdatePayload,
  LoginResponse,
  Paginated,
} from '../types';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { email, password }).then((r) => r.data),
};

export interface ProfileUpdatePayload {
  email?: string;
  fullName?: string;
  currentPassword?: string;
  newPassword?: string;
}

export const profileApi = {
  get: () => api.get<Employee>('/profile').then((r) => r.data),
  update: (payload: ProfileUpdatePayload) =>
    api.patch<LoginResponse>('/profile', payload).then((r) => r.data),
};

export interface EmployeeQuery {
  search?: string;
  page?: number;
  limit?: number;
}

export const employeeApi = {
  list: (params: EmployeeQuery) =>
    api.get<Paginated<Employee>>('/employees', { params }).then((r) => r.data),
  get: (id: string) => api.get<Employee>(`/employees/${id}`).then((r) => r.data),
  create: (payload: EmployeePayload) =>
    api.post<Employee>('/employees', payload).then((r) => r.data),
  update: (id: string, payload: EmployeeUpdatePayload) =>
    api.patch<Employee>(`/employees/${id}`, payload).then((r) => r.data),
  remove: (id: string) => api.delete<{ deleted: true }>(`/employees/${id}`).then((r) => r.data),
};

export interface AttendanceQuery {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  search?: string;
  employeeId?: string;
  status?: AttendanceStatus;
}

export const attendanceApi = {
  clockIn: (payload: { photo: Blob; fileName?: string; note?: string }) => {
    const form = new FormData();
    form.append('photo', payload.photo, payload.fileName ?? 'proof.jpg');
    if (payload.note) form.append('note', payload.note);
    return api
      .post<Attendance>('/attendance', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data);
  },
  update: (id: string, payload: { photo?: Blob; fileName?: string; note?: string }) => {
    const form = new FormData();
    if (payload.photo) form.append('photo', payload.photo, payload.fileName ?? 'proof.jpg');
    if (payload.note !== undefined) form.append('note', payload.note);
    return api
      .patch<Attendance>(`/attendance/${id}`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data);
  },
  myHistory: (params: AttendanceQuery) =>
    api.get<Paginated<Attendance>>('/attendance/me', { params }).then((r) => r.data),
  listAll: (params: AttendanceQuery) =>
    api.get<Paginated<Attendance>>('/attendance', { params }).then((r) => r.data),
  get: (id: string) => api.get<Attendance>(`/attendance/${id}`).then((r) => r.data),
  review: (id: string, payload: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string }) =>
    api.post<Attendance>(`/attendance/${id}/review`, payload).then((r) => r.data),
  /**
   * Fetch an uploaded proof photo as a Blob URL.
   * Uses a longer timeout and one retry: photos are the heaviest request and
   * slow mobile connections regularly exceed the default axios timeout.
   */
  fetchPhoto: async (path: string, opts: { thumb?: boolean } = {}): Promise<string> => {
    const fileName = path.replace(/^\/uploads\//, '');
    const suffix = opts.thumb ? '?size=thumb' : '';
    const url = `/uploads/${encodeURIComponent(fileName)}${suffix}`;
    const request = () => api.get<Blob>(url, { responseType: 'blob', timeout: 60_000 });
    let res;
    try {
      res = await request();
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status && status < 500) throw err; // 4xx: do not retry
      res = await request();
    }
    return URL.createObjectURL(res.data);
  },
};

export interface AuditQuery {
  actor?: string;
  action?: string;
  outcome?: 'success' | 'failure';
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const auditApi = {
  list: (params: AuditQuery) => api.get<Paginated<AuditEvent>>('/audit', { params }).then((r) => r.data),
};
