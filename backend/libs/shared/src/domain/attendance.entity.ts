export interface Attendance {
  id: string;
  employeeId: string;
  attendanceDate: string; // YYYY-MM-DD
  clockInAt: Date;
  clockOutAt: Date | null;
  photoPath: string | null;
  status: 'PRESENT' | 'LATE' | 'ABSENT';
  createdAt: Date;
  updatedAt: Date;
}

export type CreateAttendanceInput = Omit<Attendance, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateAttendanceInput = Partial<Omit<Attendance, 'id' | 'createdAt' | 'updatedAt'>>;
