export const ROLE_EMPLOYEE = 'EMPLOYEE';
export const ROLE_ADMIN_HRD = 'ADMIN_HRD';
export const ROLE_SUPERVISOR = 'SUPERVISOR';
export type Role = typeof ROLE_EMPLOYEE | typeof ROLE_ADMIN_HRD | typeof ROLE_SUPERVISOR;
export const ALL_ROLES: Role[] = [ROLE_EMPLOYEE, ROLE_ADMIN_HRD, ROLE_SUPERVISOR];

export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface LoginResultDto {
  accessToken: string;
  user: AuthUserDto;
}
