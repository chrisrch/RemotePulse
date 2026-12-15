import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../repository.tokens';
import { Attendance, CreateAttendanceInput, UpdateAttendanceInput } from '../../../domain/attendance.entity';
import { FindAttendanceFilter, IAttendanceRepository } from '../../interfaces/attendance.repository';

interface AttendanceRow {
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
export class PostgresAttendanceRepo implements IAttendanceRepository, OnModuleDestroy {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<Attendance | null> {
    const { rows } = await this.pool.query<AttendanceRow>('SELECT * FROM attendances WHERE id = $1 LIMIT 1', [id]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findAll(filter?: FindAttendanceFilter): Promise<Attendance[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    const add = (column: string, value: unknown) => {
      params.push(value);
      clauses.push(`${column} = $${params.length}`);
    };
    if (filter?.employeeId) add('employee_id', filter.employeeId);
    if (filter?.fromDate) add('attendance_date >=', filter.fromDate);
    if (filter?.toDate) add('attendance_date <=', filter.toDate);
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await this.pool.query<AttendanceRow>(
      `SELECT * FROM attendances${where} ORDER BY clock_in_at DESC`,
      params,
    );
    return rows.map(mapRow);
  }

  async findByEmployeeAndDate(employeeId: string, date: string): Promise<Attendance | null> {
    const { rows } = await this.pool.query<AttendanceRow>(
      'SELECT * FROM attendances WHERE employee_id = $1 AND attendance_date = $2 LIMIT 1',
      [employeeId, date],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async create(input: CreateAttendanceInput): Promise<Attendance> {
    throw new Error('PostgresAttendanceRepo.create not implemented');
  }

  async update(id: string, input: UpdateAttendanceInput): Promise<Attendance | null> {
    throw new Error('PostgresAttendanceRepo.update not implemented');
  }

  async delete(id: string): Promise<boolean> {
    throw new Error('PostgresAttendanceRepo.delete not implemented');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
