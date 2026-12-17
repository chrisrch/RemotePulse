import { EmployeeLookupDto } from "@apps/dto/employee";
import { EmployeeInput, EmployeePatch, EmployeeRecord, PageQuery, Paginated } from "@apps/shared";

export abstract class IEmployeeRepository {
  abstract list(query: PageQuery): Promise<Paginated<EmployeeRecord>>;
  abstract findById(id: string): Promise<EmployeeRecord | null>;
  abstract findByEmail(email: string): Promise<EmployeeRecord | null>;
  abstract lookup(ids: string[]): Promise<EmployeeLookupDto[]>;
  abstract create(input: EmployeeInput): Promise<EmployeeRecord>;
  abstract update(id: string, patch: EmployeePatch): Promise<EmployeeRecord | null>;
  abstract delete(id: string): Promise<boolean>;
}
