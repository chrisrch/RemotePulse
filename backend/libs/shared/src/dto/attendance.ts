export const ATTENDANCE_STATUS_PENDING = 'PENDING';
export const ATTENDANCE_STATUS_APPROVED = 'APPROVED';
export const ATTENDANCE_STATUS_REJECTED = 'REJECTED';
export type AttendanceStatus =
  | typeof ATTENDANCE_STATUS_PENDING
  | typeof ATTENDANCE_STATUS_APPROVED
  | typeof ATTENDANCE_STATUS_REJECTED;
export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  ATTENDANCE_STATUS_PENDING,
  ATTENDANCE_STATUS_APPROVED,
  ATTENDANCE_STATUS_REJECTED,
];
export const REVIEWABLE_ATTENDANCE_STATUSES: AttendanceStatus[] = [
  ATTENDANCE_STATUS_APPROVED,
  ATTENDANCE_STATUS_REJECTED,
];

export interface CreateAttendanceDto {
  employeeId: string;
  note?: string | null;
  photoPath: string; // relative path served statically, e.g. /uploads/xxx.jpg
}

export interface UpdateAttendanceDto {
  note?: string | null;
  photoPath?: string;
}

export interface ReviewAttendanceDto {
  status: AttendanceStatus;
  reviewNote?: string | null;
}

export interface AttendanceUpdateInput extends UpdateAttendanceDto {
  updatedAt: Date;
  status?: AttendanceStatus;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  reviewNote?: string | null;
}

export interface AttendanceDto {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeEmail?: string | null;
  date: string; // YYYY-MM-DD
  clockInAt: string; // ISO timestamp (original clock-in, never changed by updates)
  updatedAt: string; // ISO timestamp (last note/photo update)
  photoPath: string;
  note: string | null;
  status: AttendanceStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

/** Internal record used by repositories (Date objects). */
export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  clockInAt: Date;
  updatedAt: Date;
  photoPath: string;
  note: string | null;
  status: AttendanceStatus;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
}

export interface AttendanceInput {
  id: string;
  employeeId: string;
  date: string;
  clockInAt: Date;
  updatedAt: Date;
  photoPath: string;
  note: string | null;
  status: AttendanceStatus;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
}

export interface AttendanceListQuery {
  employeeId?: string;
  employeeIds?: string[]; // resolved from employee-service when searching by name/email
  from?: string; // YYYY-MM-DD (inclusive)
  to?: string; // YYYY-MM-DD (inclusive)
  status?: AttendanceStatus;
}
