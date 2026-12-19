import { Role } from "./user";

export interface CreateEmployeeDto {
  email: string;
  fullName: string;
  password: string;
  role: Role;
  jobTitle?: string | null;
  department?: string | null;
  active?: boolean;
}

/** HRD/supervisor may change name/email, job metadata and activation — not role or password. */
export type UpdateEmployeeDto = Partial<
  Pick<CreateEmployeeDto, 'email' | 'fullName' | 'jobTitle' | 'department' | 'active'>
>;

/**
 * Owner-only self-service account change.
 * - EMPLOYEE: password only (name/email are HRD-managed).
 * - SUPERVISOR / ADMIN_HRD: may also change their own name and email.
 * `currentPassword` is required when changing email or password.
 */
export interface UpdateProfileDto {
  email?: string;
  fullName?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface EmployeeDto {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  jobTitle: string | null;
  department: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeLookupDto {
  id: string;
  fullName: string;
  email: string;
}
