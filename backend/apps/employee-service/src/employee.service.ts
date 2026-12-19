import { Inject, Injectable } from "@nestjs/common";
import { IEmployeeRepository } from "./repositories/employee-repository.interface";
import { ALL_ROLES, AuthUserDto, Role, ROLE_ADMIN_HRD, ROLE_EMPLOYEE, ROLE_SUPERVISOR } from "@apps/dto/user";
import { ConflictError, EmployeePatch, EmployeeRecord, ForbiddenError, ListQueryDto, NotFoundError, Paginated, UnauthorizedError, ValidationError } from "@apps/shared";
import { compare, hash } from "bcrypt";
import { CreateEmployeeDto, EmployeeDto, UpdateEmployeeDto, UpdateProfileDto } from "@apps/dto/employee";
import { randomUUID } from "crypto";
import { toEmployeeDto } from "./repositories/sql/sql-employee.repository";

const BCRYPT_ROUNDS = 10;
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class EmployeeService {
  constructor(
    @Inject(IEmployeeRepository)
    private readonly repo: IEmployeeRepository
  ) { }

  async validateCredentials(email: string, password: string): Promise<AuthUserDto> {
    const record = await this.repo.findByEmail(email.trim().toLowerCase());
    if (!record)
      throw new UnauthorizedError('Invalid email or password');
    const ok = await compare(password, record.passwordHash);
    if (!ok)
      throw new UnauthorizedError('Invalid email or password');
    if (!record.active)
      throw new UnauthorizedError('Account is deactivated. Contact HRD.');

    return { id: record.id, email: record.email, fullName: record.fullName, role: record.role };
  }

  async list(query: ListQueryDto): Promise<Paginated<EmployeeDto>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const result = await this.repo.list({ ...query, page, limit });
    return { ...result, items: result.items.map(toEmployeeDto) };
  }

  async lookup(ids: string[]): Promise<{ id: string; fullName: string, email: string }[]> {
    return this.repo.lookup(ids);
  }

  async get(id: string): Promise<EmployeeDto> {
    const record = await this.repo.findById(id);
    if (!record)
      throw new NotFoundError('Employee not found');
    return toEmployeeDto(record);
  }

  async create(dto: CreateEmployeeDto, actorRole?: Role): Promise<EmployeeDto> {
    if (!ALL_ROLES.includes(dto.role))
      throw new ValidationError('Invalid role');
    if (dto.role === ROLE_SUPERVISOR && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Only a supervisor can create a SUPERVISOR account');
    if (dto.role === ROLE_ADMIN_HRD && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Only a supervisor can create an ADMIN_HRD account');

    const email = dto.email.trim().toLowerCase();
    if (!EMAIL_RX.test(email))
      throw new ValidationError('Invalid email format');
    if (!dto.fullName?.trim())
      throw new ValidationError('Full name is required');
    if (!dto.password || dto.password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters');
    }

    const existing = await this.repo.findByEmail(email);
    if (existing)
      throw new ConflictError('Email already registered');

    const now = new Date();
    const created = await this.repo.create({
      id: randomUUID(),
      email,
      fullName: dto.fullName.trim(),
      passwordHash: await hash(dto.password, BCRYPT_ROUNDS),
      role: dto.role,
      jobTitle: dto.jobTitle?.trim() || null,
      department: dto.department?.trim() || null,
      active: dto.active ?? true,
      createdAt: now,
      updatedAt: now,
    });
    return toEmployeeDto(created);
  }

  async update(id: string, rawDto: UpdateEmployeeDto & Record<string, unknown>, actorRole?: Role): Promise<EmployeeDto> {
    const existing = await this.repo.findById(id);
    if (!existing)
      throw new NotFoundError('Employee not found');

    // Role and password cannot be changed through employee management.
    if (rawDto.role !== undefined) {
      throw new ForbiddenError('Role cannot be changed from employee edit');
    }
    const forbiddenKeys = ['password', 'newPassword', 'currentPassword'] as const;
    if (forbiddenKeys.some((key) => rawDto[key] !== undefined)) {
      throw new ForbiddenError('Password can only be changed by the account owner from their profile');
    }
    const dto = rawDto as UpdateEmployeeDto;

    if (existing.role === ROLE_SUPERVISOR && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Cannot modify a SUPERVISOR account');
    if (existing.role === ROLE_ADMIN_HRD && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Cannot modify an ADMIN_HRD account');
    if (actorRole !== ROLE_SUPERVISOR && existing.role === ROLE_ADMIN_HRD && dto.active === false) {
      throw new ForbiddenError('Cannot deactivate an ADMIN_HRD account');
    }

    const patch: EmployeePatch = { updatedAt: new Date() };
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      if (!EMAIL_RX.test(email))
        throw new ValidationError('Invalid email format');
      if (email !== existing.email) {
        const duplicate = await this.repo.findByEmail(email);
        if (duplicate && duplicate.id !== id)
          throw new ConflictError('Email already registered');
      }
      patch.email = email;
    }
    if (dto.fullName !== undefined) {
      if (!dto.fullName.trim())
        throw new ValidationError('Full name is required');
      patch.fullName = dto.fullName.trim();
    }
    if (dto.jobTitle !== undefined)
      patch.jobTitle = dto.jobTitle?.trim() || null;
    if (dto.department !== undefined)
      patch.department = dto.department?.trim() || null;
    if (dto.active !== undefined)
      patch.active = dto.active;

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError('Employee not found');
    return toEmployeeDto(updated);
  }

  /**
   * Owner-only self-service update.
   * EMPLOYEE may only change their password (name/email are HRD-managed).
   * SUPERVISOR and ADMIN_HRD may also change their own name and email.
   */
  async updateProfile(id: string, rawDto: UpdateProfileDto & Record<string, unknown>): Promise<EmployeeDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Employee not found');

    const wantsEmail =
      rawDto.email !== undefined && String(rawDto.email).trim().toLowerCase() !== existing.email;
    const wantsName =
      rawDto.fullName !== undefined && String(rawDto.fullName).trim() !== existing.fullName;

    if ((wantsEmail || wantsName) && existing.role === ROLE_EMPLOYEE) {
      throw new ForbiddenError('Employees must contact HRD to change their name or email');
    }

    const dto = rawDto as UpdateProfileDto;
    const wantsPassword = dto.newPassword !== undefined && dto.newPassword !== '';
    if (!wantsEmail && !wantsName && !wantsPassword) {
      throw new ValidationError('Provide a new password, name or email to update');
    }

    if (wantsEmail || wantsPassword) {
      if (!dto.currentPassword) {
        throw new ValidationError('Current password is required to change email or password');
      }
      const ok = await compare(dto.currentPassword, existing.passwordHash);
      if (!ok) throw new UnauthorizedError('Current password is incorrect');
    }

    const patch: EmployeePatch = { updatedAt: new Date() };
    if (wantsEmail) {
      const email = dto.email!.trim().toLowerCase();
      if (!EMAIL_RX.test(email)) throw new ValidationError('Invalid email format');
      const duplicate = await this.repo.findByEmail(email);
      if (duplicate && duplicate.id !== id) throw new ConflictError('Email already registered');
      patch.email = email;
    }
    if (wantsName) {
      if (!dto.fullName!.trim()) throw new ValidationError('Full name is required');
      patch.fullName = dto.fullName!.trim();
    }
    if (wantsPassword) {
      if (dto.newPassword!.length < 6) throw new ValidationError('Password must be at least 6 characters');
      patch.passwordHash = await hash(dto.newPassword!, BCRYPT_ROUNDS);
    }

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError('Employee not found');
    return toEmployeeDto(updated);
  }

  async delete(id: string, actorRole?: Role): Promise<{ deleted: true }> {
    const existing: EmployeeRecord | null = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Employee not found');
    if (existing.role === ROLE_SUPERVISOR && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Cannot delete a SUPERVISOR account');
    if (existing.role === ROLE_ADMIN_HRD && actorRole !== ROLE_SUPERVISOR)
      throw new ForbiddenError('Cannot delete an ADMIN_HRD account');
    await this.repo.delete(id);
    return { deleted: true };
  }
}

