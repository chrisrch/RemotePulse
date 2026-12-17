import { AttendanceInput, AttendanceListQuery, AttendanceRecord, PageQuery, Paginated } from "@apps/shared";

/** Persistence port for attendance records (append-only from the app's POV). */
export abstract class IAttendanceRepository {
  abstract create(input: AttendanceInput): Promise<AttendanceRecord>;
  abstract findById(id: string): Promise<AttendanceRecord | null>;
  abstract listByEmployee(employeeId: string, query: PageQuery): Promise<Paginated<AttendanceRecord>>;
  abstract listAll(filters: AttendanceListQuery, query: PageQuery): Promise<Paginated<AttendanceRecord>>;
}
