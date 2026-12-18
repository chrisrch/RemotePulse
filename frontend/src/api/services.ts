import { api } from './axios';
import type {
  Attendance,
  AuditEvent,
  Employee,
  EmployeePayload,
  LoginResponse,
  Paginated,
} from '../types';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { email, password }).then((r) => r.data),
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
  update: (id: string, payload: Partial<EmployeePayload>) =>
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
  myHistory: (params: AttendanceQuery) =>
    api.get<Paginated<Attendance>>('/attendance/me', { params }).then((r) => r.data),
  listAll: (params: AttendanceQuery) =>
    api.get<Paginated<Attendance>>('/attendance', { params }).then((r) => r.data),
  get: (id: string) => api.get<Attendance>(`/attendance/${id}`).then((r) => r.data),
  /** Fetch a protected uploaded photo as a Blob URL (requires Authorization header). */
  fetchPhoto: async (path: string): Promise<string> => {
    const fileName = path.replace(/^\/uploads\//, '');
    const res = await api.get<Blob>(`/files/uploads/${encodeURIComponent(fileName)}`, {
      responseType: 'blob',
    });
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
