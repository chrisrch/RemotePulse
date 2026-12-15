import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../repository.tokens';
import { Attendance, CreateAttendanceInput, UpdateAttendanceInput } from '../../../domain/attendance.entity';
import { FindAttendanceFilter, IAttendanceRepository } from '../../interfaces/attendance.repository';

interface AttendanceRow extends RowDataPacket {
  id: string;
  employee_id: string;
  attendance_date: Date | string;
  clock_in_at: Date;
  clock_out_at: Date | null;
  photo_path: string | null;
  status: Attendance['status'];
  created_at: Date;
  updated_at: Date;
}

const mapRow = (row: AttendanceRow): Attendance => ({
  id: row.id,
  employeeId: row.employee_id,
  attendanceDate: new Date(row.attendance_date).toISOString().slice(0, 10),
  clockInAt: row.clock_in_at,
  clockOutAt: row.clock_out_at,
  photoPath: row.photo_path,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

@Injectable()
export class MysqlAttendanceRepo implements IAttendanceRepository, OnModuleDestroy {
  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<Attendance | null> {
    const [rows] = await this.pool.query<AttendanceRow[]>('SELECT * FROM attendances WHERE id = ? LIMIT 1', [id]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findAll(filter?: FindAttendanceFilter): Promise<Attendance[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (filter?.employeeId) {
      clauses.push('employee_id = ?');
      params.push(filter.employeeId);
    }
    if (filter?.fromDate) {
      clauses.push('attendance_date >= ?');
      params.push(filter.fromDate);
    }
    if (filter?.toDate) {
      clauses.push('attendance_date <= ?');
      params.push(filter.toDate);
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await this.pool.query<AttendanceRow[]>(
      `SELECT * FROM attendances${where} ORDER BY clock_in_at DESC`,
      params,
    );
    return rows.map(mapRow);
  }

  async findByEmployeeAndDate(employeeId: string, date: string): Promise<Attendance | null> {
    const [rows] = await this.pool.query<AttendanceRow[]>(
      'SELECT * FROM attendances WHERE employee_id = ? AND attendance_date = ? LIMIT 1',
      [employeeId, date],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async create(input: CreateAttendanceInput): Promise<Attendance> {
    throw new Error('MysqlAttendanceRepo.create not implemented');
  }

  async update(id: string, input: UpdateAttendanceInput): Promise<Attendance | null> {
    throw new Error('MysqlAttendanceRepo.update not implemented');
  }

  async delete(id: string): Promise<boolean> {
    throw new Error('MysqlAttendanceRepo.delete not implemented');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
