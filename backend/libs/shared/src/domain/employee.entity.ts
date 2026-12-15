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

export type CreateEmployeeInput = Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateEmployeeInput = Partial<Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>>;
