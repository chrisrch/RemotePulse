export interface CreateAttendanceDto {
  employeeId: string;
  note?: string | null;
  photoPath: string; // relative path served statically, e.g. /uploads/xxx.jpg
}

export interface AttendanceDto {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeEmail?: string | null;
  date: string; // YYYY-MM-DD
  clockInAt: string; // ISO timestamp
  photoPath: string;
  note: string | null;
  createdAt: string;
}

/** Internal record used by repositories (Date objects). */
export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  clockInAt: Date;
  photoPath: string;
  note: string | null;
  createdAt: Date;
}

export interface AttendanceInput {
  id: string;
  employeeId: string;
  date: string;
  clockInAt: Date;
  photoPath: string;
  note: string | null;
  createdAt: Date;
}

export interface AttendanceListQuery {
  employeeId?: string;
  employeeIds?: string[]; // resolved from employee-service when searching by name/email
  from?: string; // YYYY-MM-DD (inclusive)
  to?: string; // YYYY-MM-DD (inclusive)
}

