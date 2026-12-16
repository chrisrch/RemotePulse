export const ROLE_EMPLOYEE = 'EMPLOYEE';
export const ROLE_ADMIN_HRD = 'ADMIN_HRD';
export type Role = typeof ROLE_EMPLOYEE | typeof ROLE_ADMIN_HRD;
export const ALL_ROLES: Role[] = [ROLE_EMPLOYEE, ROLE_ADMIN_HRD];

export interface CreateEmployeeDto {
  email: string;
  fullName: string;
  password: string;
  role: Role;
  jobTitle?: string | null;
  department?: string | null;
  active?: boolean;
}

export type UpdateEmployeeDto = Partial<
  Omit<CreateEmployeeDto, 'email'> & { email: string }
>;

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
