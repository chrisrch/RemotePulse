import { CreateEmployeeInput, Employee, UpdateEmployeeInput } from '../../domain/employee.entity';

export interface IEmployeeRepository {
  findById(id: string): Promise<Employee | null>;
  findByEmail(email: string): Promise<Employee | null>;
  findAll(): Promise<Employee[]>;
  create(input: CreateEmployeeInput): Promise<Employee>;
  update(id: string, input: UpdateEmployeeInput): Promise<Employee | null>;
  delete(id: string): Promise<boolean>;
}
