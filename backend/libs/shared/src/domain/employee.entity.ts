import { EmployeeDto } from "@apps/dto/employee";
import { Role } from "@apps/dto/user";

export interface Employee {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: 'EMPLOYEE' | 'HRD_ADMIN';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}


export type EmployeePatch = Partial<Omit<EmployeeInput, 'id' | 'createdAt'>>;
export type CreateEmployeeInput = Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateEmployeeInput = Partial<Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>>;


export interface EmployeeRecord extends Omit<EmployeeDto, 'createdAt' | 'updatedAt'> {
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}


export interface EmployeeInput {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: Role;
  jobTitle: string | null;
  department: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}
