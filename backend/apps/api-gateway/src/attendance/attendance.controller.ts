import { AttendanceDto } from "@apps/dto/attendance";
import { EmployeeDto } from "@apps/dto/employee";
import {
  ATTENDANCE_PATTERNS,
  ATTENDANCE_STATUSES,
  AttendanceStatus,
  EMPLOYEE_PATTERNS,
  JwtPayload,
  Paginated,
  REVIEWABLE_ATTENDANCE_STATUSES,
} from "@apps/shared";
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { FileInterceptor } from "@nestjs/platform-express";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";
import { Request, Response } from 'express';
import { randomUUID } from "crypto";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { Public, Roles } from "../auth/decorators";
import { ROLE_ADMIN_HRD, ROLE_EMPLOYEE, ROLE_SUPERVISOR } from "@apps/dto/user";
import { CurrentUser } from "../auth/current-user.decorator";
import { ATTENDANCE_CLIENT, EMPLOYEE_CLIENT } from "../clients/clients.tokens";
import { callRpc } from "../common/rpc";
import { diskStorage } from 'multer';
import { Audit } from "../common/audit.decorator";
import { ensureThumbnail, processProofPhoto, thumbFileName } from "./photo.util";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5MB
const UPLOAD_DIR = resolveUploadDir();

/**
 * Uploads may have been written relative to the repo root or backend/ depending
 * on where the gateway process was started from. Resolve a single canonical
 * directory and search fallbacks when serving older files.
 */
function uploadDirCandidates(): string[] {
  const candidates = [
    process.env.UPLOAD_DIR ? join(process.cwd(), process.env.UPLOAD_DIR) : null,
    join(process.cwd(), 'uploads'),
    join(process.cwd(), 'backend', 'uploads'),
    join(process.cwd(), '..', 'uploads'),
    join(process.cwd(), '..', 'backend', 'uploads'),
  ].filter((v): v is string => Boolean(v));
  return [...new Set(candidates)];
}

function resolveUploadDir(): string {
  const candidates = uploadDirCandidates();
  const existingWithFiles = candidates.find((dir) => {
    if (!existsSync(dir)) return false;
    return true;
  });
  return existingWithFiles ?? candidates[0];
}

function resolveStoredFile(filename: string): string | null {
  for (const dir of uploadDirCandidates()) {
    const filePath = join(dir, filename);
    if (existsSync(filePath)) return filePath;
  }
  return null;
}
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });
}

function photoUploadInterceptor() {
  return FileInterceptor('photo', {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        ensureUploadDir();
        cb(null, UPLOAD_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = ALLOWED_MIME[file.mimetype] ?? '.jpg';
        cb(null, `${Date.now()}-${randomUUID()}${ext}`);
      },
    }),
    limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME[file.mimetype]) {
        cb(new BadRequestException('Only JPEG, PNG or WEBP images are allowed'), false);
        return;
      }
      cb(null, true);
    },
  });
}

export class CreateAttendanceBody {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class UpdateAttendanceBody {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ReviewAttendanceBody {
  @IsIn(REVIEWABLE_ATTENDANCE_STATUSES, {
    message: `status must be one of: ${REVIEWABLE_ATTENDANCE_STATUSES.join(', ')}`,
  })
  status!: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNote?: string | null;
}

export class MyHistoryQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

export class ListAttendanceQuery extends MyHistoryQuery {
  @IsOptional()
  // Accepts a SQL UUID or a Mongo ObjectId so the query works on every backend.
  @Matches(/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24})$/i, {
    message: 'employeeId must be a valid id',
  })
  employeeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(ATTENDANCE_STATUSES, { message: `status must be one of: ${ATTENDANCE_STATUSES.join(', ')}` })
  status?: AttendanceStatus;
}

@Controller('attendance')
export class AttendanceController {
  constructor(
    @Inject(ATTENDANCE_CLIENT) private readonly attendance: ClientProxy,
    @Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy,
  ) { }

  /**
   * EMPLOYEE clock-in. Multipart: field "photo" required, optional text field "note".
   */
  @Post()
  @Roles(ROLE_EMPLOYEE)
  @Audit('attendance.clockIn', { targetFromResult: 'id' })
  @UseInterceptors(photoUploadInterceptor())
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateAttendanceBody,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<AttendanceDto> {
    if (!file) throw new BadRequestException('Proof-of-work photo is required (field name: "photo")');
    const processed = await processProofPhoto(UPLOAD_DIR, file.filename);
    const photoPath = `/uploads/${processed.filename}`;
    return callRpc<AttendanceDto>(this.attendance, ATTENDANCE_PATTERNS.CREATE, {
      employeeId: user.sub,
      note: body.note,
      photoPath,
    });
  }

  /**
   * EMPLOYEE: update own attendance note/photo. Multipart: optional field "photo",
   * optional text field "note". Original clockInAt is unchanged; updatedAt changes.
   */
  @Patch(':id')
  @Roles(ROLE_EMPLOYEE)
  @Audit('attendance.update', { targetFromResult: 'id' })
  @UseInterceptors(photoUploadInterceptor())
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: UpdateAttendanceBody,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<AttendanceDto> {
    if (body.note === undefined && !file) {
      throw new BadRequestException('Provide note or photo to update');
    }
    const processed = file ? await processProofPhoto(UPLOAD_DIR, file.filename) : null;
    return callRpc<AttendanceDto>(this.attendance, ATTENDANCE_PATTERNS.UPDATE, {
      id,
      employeeId: user.sub,
      note: body.note,
      photoPath: processed ? `/uploads/${processed.filename}` : undefined,
    });
  }

  /** EMPLOYEE: own attendance history. */
  @Get('me')
  @Roles(ROLE_EMPLOYEE)
  myHistory(
    @CurrentUser() user: JwtPayload,
    @Query() query: MyHistoryQuery,
  ): Promise<Paginated<AttendanceDto>> {
    return callRpc<Paginated<AttendanceDto>>(this.attendance, ATTENDANCE_PATTERNS.MY_HISTORY, {
      employeeId: user.sub,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      from: query.from,
      to: query.to,
    });
  }

  /** HRD ADMIN: view-only monitoring of all attendance records. */
  @Get()
  @Roles(ROLE_ADMIN_HRD, ROLE_SUPERVISOR)
  async list(@Query() query: ListAttendanceQuery): Promise<Paginated<AttendanceDto>> {
    const filters: { employeeId?: string; employeeIds?: string[]; from?: string; to?: string; status?: AttendanceStatus } = {
      employeeId: query.employeeId,
      from: query.from,
      to: query.to,
      status: query.status,
    };

    if (query.search?.trim()) {
      const matched = await callRpc<Paginated<EmployeeDto>>(this.employees, EMPLOYEE_PATTERNS.LIST, {
        search: query.search.trim(),
        page: 1,
        limit: 100,
      });
      const ids = matched.items.map((e) => e.id);
      if (ids.length === 0) {
        return { items: [], total: 0, page: query.page ?? 1, limit: query.limit ?? 10 };
      }
      filters.employeeIds = ids;
    }

    return callRpc<Paginated<AttendanceDto>>(this.attendance, ATTENDANCE_PATTERNS.LIST_ALL, {
      filters,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    });
  }

  /** HRD ADMIN: approve or reject an attendance proof. */
  @Post(':id/review')
  @HttpCode(HttpStatus.OK)
  @Roles(ROLE_ADMIN_HRD)
  @Audit('attendance.review', { targetFromResult: 'id' })
  review(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: ReviewAttendanceBody,
  ): Promise<AttendanceDto> {
    return callRpc<AttendanceDto>(this.attendance, ATTENDANCE_PATTERNS.REVIEW, {
      id,
      status: body.status,
      reviewNote: body.reviewNote,
      reviewerId: user.sub,
    });
  }

  @Get(':id')
  @Roles(ROLE_ADMIN_HRD, ROLE_SUPERVISOR)
  get(@Param('id') id: string): Promise<AttendanceDto> {
    return callRpc<AttendanceDto>(this.attendance, ATTENDANCE_PATTERNS.GET, { id });
  }
}

@Public()
@Controller('uploads')
export class FilesController {
  @Get(':filename')
  async serve(
    @Param('filename') filename: string,
    @Query('size') size: string | undefined,
    @Res() res: Response,
    _req?: Request,
  ) {
    // prevent path traversal
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).json({ statusCode: 400, message: 'Invalid filename' });
      return;
    }

    const storedPath = resolveStoredFile(filename);
    if (!storedPath) {
      res.status(404).json({ statusCode: 404, message: 'File not found' });
      return;
    }
    const originalDir = join(storedPath, '..');

    if (size === 'thumb' && !filename.includes('-thumb')) {
      const thumbPath = await ensureThumbnail(originalDir, filename);
      if (thumbPath) {
        res.sendFile(thumbPath, {
          headers: {
            'Content-Type': 'image/jpeg',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, max-age=86400, immutable',
          },
        });
        return;
      }
    }

    res.sendFile(storedPath, {
      headers: {
        'Content-Type': MIME_BY_EXT[filename.slice(filename.lastIndexOf('.')).toLowerCase()] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=86400, immutable',
      },
    });
  }
}
