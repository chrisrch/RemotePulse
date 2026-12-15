import { Attendance, CreateAttendanceInput, UpdateAttendanceInput } from '../../domain/attendance.entity';

export interface FindAttendanceFilter {
  employeeId?: string;
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
}

export interface IAttendanceRepository {
  findById(id: string): Promise<Attendance | null>;
  findAll(filter?: FindAttendanceFilter): Promise<Attendance[]>;
  findByEmployeeAndDate(employeeId: string, date: string): Promise<Attendance | null>;
  create(input: CreateAttendanceInput): Promise<Attendance>;
  update(id: string, input: UpdateAttendanceInput): Promise<Attendance | null>;
  delete(id: string): Promise<boolean>;
}
