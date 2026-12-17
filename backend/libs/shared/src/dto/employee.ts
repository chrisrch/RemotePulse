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
