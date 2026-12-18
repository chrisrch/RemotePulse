import { AttendanceDto } from "@apps/dto/attendance";
import { EmployeeDto } from "@apps/dto/employee";
import { ATTENDANCE_PATTERNS, EMPLOYEE_PATTERNS, JwtPayload, Paginated } from "@apps/shared";
import { BadRequestException, Body, Controller, Get, Inject, Param, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { FileInterceptor } from "@nestjs/platform-express";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from "class-validator";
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

const UPLOAD_DIR = join(process.cwd(), 'uploads');
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5MB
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
  @IsUUID('all', { message: 'employeeId must be a valid id' })
  employeeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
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
  @UseInterceptors(photoUploadInterceptor())
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateAttendanceBody,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<AttendanceDto> {
    if (!file) throw new BadRequestException('Proof-of-work photo is required (field name: "photo")');
    const photoPath = `/uploads/${file.filename}`;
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
    return callRpc<AttendanceDto>(this.attendance, ATTENDANCE_PATTERNS.UPDATE, {
      id,
      employeeId: user.sub,
      note: body.note,
      photoPath: file ? `/uploads/${file.filename}` : undefined,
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
    const filters: { employeeId?: string; employeeIds?: string[]; from?: string; to?: string } = {
      employeeId: query.employeeId,
      from: query.from,
      to: query.to,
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
  serve(
    @Param('filename') filename: string,
    @Res() res: Response,
    _req?: Request,
  ) {
    // prevent path traversal
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).json({ statusCode: 400, message: 'Invalid filename' });
      return;
    }
    const filePath = join(UPLOAD_DIR, filename);
    if (!existsSync(filePath)) {
      res.status(404).json({ statusCode: 404, message: 'File not found' });
      return;
    }
    res.sendFile(filePath, {
      headers: {
        'Content-Type': MIME_BY_EXT[filename.slice(filename.lastIndexOf('.')).toLowerCase()] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      },
    });
  }
}
