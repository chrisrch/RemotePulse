import { AttendanceInput, AttendanceListQuery, AttendanceRecord, PageQuery, Paginated, AttendanceUpdateInput } from "@apps/shared";


/** Persistence port for attendance records. */
export abstract class IAttendanceRepository {
  abstract create(input: AttendanceInput): Promise<AttendanceRecord>;
  abstract findById(id: string): Promise<AttendanceRecord | null>;
  abstract findByEmployeeAndDate(employeeId: string, date: string): Promise<AttendanceRecord | null>;
  abstract update(id: string, patch: AttendanceUpdateInput): Promise<AttendanceRecord | null>;
  abstract listByEmployee(employeeId: string, query: PageQuery): Promise<Paginated<AttendanceRecord>>;
  abstract listAll(filters: AttendanceListQuery, query: PageQuery): Promise<Paginated<AttendanceRecord>>;
}
