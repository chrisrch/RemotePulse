import { Inject, Injectable, Logger, OnModuleInit, Optional } from "@nestjs/common";
import { AttendanceDto, AttendanceListQuery, AttendanceRecord, CreateAttendanceDto } from "@shared/dto/attendance";
import { ClientProxy } from "@nestjs/microservices";
import { EmployeeLookupDto } from "@shared/dto/employee";
import { firstValueFrom, timeout } from "rxjs";
import { BadRequestError, EMPLOYEE_PATTERNS, NotFoundError, Paginated, ValidationError } from "@shared/index";
import { randomUUID } from "crypto";
import { IAttendanceRepository } from "./repositories/attendance-repository.interface";

export const EMPLOYEE_CLIENT = 'EMPLOYEE_CLIENT';
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

function toDto(record: AttendanceRecord): AttendanceDto {
  return {
    id: record.id,
    employeeId: record.employeeId,
    date: record.date,
    clockInAt: record.clockInAt.toISOString(),
    photoPath: record.photoPath,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
  };
}

@Injectable()
export class AttendanceService implements OnModuleInit {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @Inject(IAttendanceRepository)
    private readonly repo: IAttendanceRepository,

    @Optional()
    @Inject(EMPLOYEE_CLIENT)
    private readonly employeeClient: ClientProxy | null,
  ) { }

  onModuleInit() {
    if (!this.employeeClient) {
      this.logger.warn("EMPLOYEE_CLIENT not configured - employee info will be omitted");
    }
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
    const date = now.toISOString().slice(0, 10);

    const record = await this.repo.create({
      id: randomUUID(),
      employeeId: dto.employeeId,
      date,
      clockInAt: now,
      photoPath: dto.photoPath,
      note: dto.note?.trim() || null,
      createdAt: now,
    });
    const [enriched] = await this.enrich([toDto(record)]);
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

