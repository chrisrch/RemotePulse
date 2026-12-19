import { Inject, Injectable, Logger, OnModuleInit, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ATTENDANCE_STATUS_APPROVED,
  ATTENDANCE_STATUS_PENDING,
  ATTENDANCE_STATUS_REJECTED,
  ATTENDANCE_STATUSES,
  REVIEWABLE_ATTENDANCE_STATUSES,
  AttendanceDto,
  AttendanceListQuery,
  AttendanceRecord,
  AttendanceStatus,
  BadRequestError,
  ConflictError,
  CreateAttendanceDto,
  EMPLOYEE_PATTERNS,
  ForbiddenError,
  NotFoundError,
  Paginated,
  ReviewAttendanceDto,
  UpdateAttendanceDto,
  AttendanceUpdateInput,
  ValidationError,
  isUniqueViolation,
} from "@apps/shared";
import { ClientProxy } from "@nestjs/microservices";
import { firstValueFrom, timeout } from "rxjs";
import { randomUUID } from "crypto";
import { IAttendanceRepository } from "./repositories/attendance-repository.interface";
import { EmployeeLookupDto } from "@apps/dto/employee";

export const EMPLOYEE_CLIENT = 'EMPLOYEE_CLIENT';
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

function toDto(record: AttendanceRecord): AttendanceDto {
  return {
    id: record.id,
    employeeId: record.employeeId,
    date: record.date,
    clockInAt: record.clockInAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    photoPath: record.photoPath,
    note: record.note,
    status: record.status ?? ATTENDANCE_STATUS_PENDING,
    reviewedBy: record.reviewedBy ?? null,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    reviewNote: record.reviewNote ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

@Injectable()
export class AttendanceService implements OnModuleInit {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @Inject(IAttendanceRepository)
    private readonly repo: IAttendanceRepository,

    private readonly config: ConfigService,

    @Optional()
    @Inject(EMPLOYEE_CLIENT)
    private readonly employeeClient: ClientProxy | null,
  ) { }

  onModuleInit() {
    if (!this.employeeClient) {
      this.logger.warn("EMPLOYEE_CLIENT not configured - employee info will be omitted");
    }
  }

  private dateInTimeZone(now: Date): string {
    const timeZone = this.config.get<string>('APP_TIMEZONE', 'Asia/Jakarta');
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);
      const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
      const date = `${get('year')}-${get('month')}-${get('day')}`;
      if (DATE_RX.test(date)) return date;
    } catch {
      this.logger.warn(`Invalid APP_TIMEZONE "${timeZone}", falling back to UTC`);
    }
    return now.toISOString().slice(0, 10);
  }

  private async lookup(ids: string[]): Promise<Map<string, EmployeeLookupDto>> {
    const map = new Map<string, EmployeeLookupDto>();
    if (!this.employeeClient || ids.length === 0)
      return map;
    try {
      const rows = await firstValueFrom(
        this.employeeClient
          .send<EmployeeLookupDto[], { ids: string[] }>(EMPLOYEE_PATTERNS.LOOKUP, { ids })
          .pipe(timeout(3000)),
      );
      for (const row of rows ?? []) map.set(row.id, row);
    } catch (err) {
      this.logger.warn(`Employee lookup failed: ${(err as Error).message}`);
    }
    return map;
  }

  private async enrich(records: AttendanceDto[]): Promise<AttendanceDto[]> {
    const lookup = await this.lookup(records.map((r) => r.employeeId));
    return records.map((r) => ({
      ...r,
      employeeName: lookup.get(r.employeeId)?.fullName ?? null,
      employeeEmail: lookup.get(r.employeeId)?.email ?? null,
    }));
  }

  async create(dto: CreateAttendanceDto): Promise<AttendanceDto> {
    if (!dto.employeeId)
      throw new BadRequestError('employeeId is required');
    if (!dto.photoPath)
      throw new ValidationError('Proof of work photo is required');
    if (dto.note && dto.note.length > 500)
      throw new ValidationError('Note must be at most 500 characters');

    const now = new Date();
    const date = this.dateInTimeZone(now);

    const duplicate = await this.repo.findByEmployeeAndDate(dto.employeeId, date);
    if (duplicate) throw new ConflictError('Attendance already submitted for today');

    let record: AttendanceRecord;
    try {
      record = await this.repo.create({
        id: randomUUID(),
        employeeId: dto.employeeId,
        date,
        clockInAt: now,
        updatedAt: now,
        photoPath: dto.photoPath,
        note: dto.note?.trim() || null,
        status: ATTENDANCE_STATUS_PENDING,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: now,
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictError('Attendance already submitted for today');
      throw err;
    }
    const [enriched] = await this.enrich([toDto(record)]);
    return enriched;
  }

  async update(employeeId: string, id: string, dto: UpdateAttendanceDto): Promise<AttendanceDto> {
    if (!employeeId) throw new BadRequestError('employeeId is required');
    if (!id) throw new BadRequestError('Attendance id is required');
    if (dto.note === undefined && dto.photoPath === undefined)
      throw new ValidationError('Provide note or photo to update');
    if (dto.note !== undefined && dto.note !== null && dto.note.length > 500)
      throw new ValidationError('Note must be at most 500 characters');
    if (dto.photoPath !== undefined && !dto.photoPath.trim())
      throw new ValidationError('Proof of work photo is required');

    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Attendance record not found');
    if (existing.employeeId !== employeeId)
      throw new ForbiddenError('You can only update your own attendance');
    // Approved attendance is final; a rejected one must have its photo replaced.
    if (existing.status === ATTENDANCE_STATUS_APPROVED)
      throw new ForbiddenError('Approved attendance is locked and cannot be changed');
    if (existing.status === ATTENDANCE_STATUS_REJECTED && dto.photoPath === undefined)
      throw new ValidationError('Rejected attendance requires a replacement photo');

    const now = new Date();
    const patch: AttendanceUpdateInput = { updatedAt: now };
    if (dto.note !== undefined)
      patch.note = dto.note === null ? null : (dto.note.trim() || null);
    if (dto.photoPath !== undefined) {
      patch.photoPath = dto.photoPath.trim();
      patch.status = ATTENDANCE_STATUS_PENDING;
      patch.reviewedBy = null;
      patch.reviewedAt = null;
      patch.reviewNote = null;
    }

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError('Attendance record not found');
    const [enriched] = await this.enrich([toDto(updated)]);
    return enriched;
  }

  async review(
    id: string,
    dto: ReviewAttendanceDto,
    reviewerId: string,
  ): Promise<AttendanceDto> {
    if (!id) throw new BadRequestError('Attendance id is required');
    if (!reviewerId) throw new BadRequestError('reviewerId is required');
    if (!ATTENDANCE_STATUSES.includes(dto.status) || !REVIEWABLE_ATTENDANCE_STATUSES.includes(dto.status))
      throw new ValidationError(`status must be one of: ${REVIEWABLE_ATTENDANCE_STATUSES.join(', ')}`);
    if (dto.reviewNote !== undefined && dto.reviewNote !== null && dto.reviewNote.length > 500)
      throw new ValidationError('Review note must be at most 500 characters');

    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Attendance record not found');
    if (existing.status !== ATTENDANCE_STATUS_PENDING)
      throw new ConflictError('Attendance has already been reviewed. Wait for the employee to submit a new photo.');

    const now = new Date();
    const updated = await this.repo.update(id, {
      updatedAt: now,
      status: dto.status as AttendanceStatus,
      reviewedBy: reviewerId,
      reviewedAt: now,
      reviewNote: (dto.reviewNote ?? '').trim() || null,
    });
    if (!updated) throw new NotFoundError('Attendance record not found');
    const [enriched] = await this.enrich([toDto(updated)]);
    return enriched;
  }

  private parsePaging(query: { page?: number; limit?: number }) {
    return {
      page: Math.max(1, Number(query.page) || 1),
      limit: Math.min(100, Math.max(1, Number(query.limit) || 10)),
    };
  }

  async myHistory(
    employeeId: string,
    query: { page?: number; limit?: number; from?: string; to?: string },
  ): Promise<Paginated<AttendanceDto>> {
    this.validateRange(query.from, query.to);
    const paging = this.parsePaging(query);
    const result = await this.repo.listAll(
      { employeeId, from: query.from, to: query.to },
      paging,
    );
    return { items: result.items.map(toDto), total: result.total, page: paging.page, limit: paging.limit };
  }

  async listAll(
    filters: AttendanceListQuery,
    query: { page?: number; limit?: number },
  ): Promise<Paginated<AttendanceDto>> {
    this.validateRange(filters.from, filters.to);
    const paging = this.parsePaging(query);
    const result = await this.repo.listAll(filters, paging);
    const items = await this.enrich(result.items.map(toDto));
    return { items, total: result.total, page: paging.page, limit: paging.limit };
  }

  async get(id: string): Promise<AttendanceDto> {
    const record = await this.repo.findById(id);
    if (!record)
      throw new NotFoundError('Attendance record not found');
    const [enriched] = await this.enrich([toDto(record)]);
    return enriched;
  }

  private validateRange(from?: string, to?: string) {
    if (from && !DATE_RX.test(from)) throw new ValidationError('from must be YYYY-MM-DD');
    if (to && !DATE_RX.test(to)) throw new ValidationError('to must be YYYY-MM-DD');
    if (from && to && from > to) throw new ValidationError('from must be before or equal to to');
  }
}
