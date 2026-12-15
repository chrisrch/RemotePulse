import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../repository.tokens';
import { CreateEmployeeInput, Employee, UpdateEmployeeInput } from '../../../domain/employee.entity';
import { IEmployeeRepository } from '../../interfaces/employee.repository';

interface EmployeeRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: Employee['role'];
  is_active: number | boolean;
  created_at: Date;
  updated_at: Date;
}

const mapRow = (row: EmployeeRow): Employee => ({
  id: row.id,
  email: row.email,
  passwordHash: row.password_hash,
  fullName: row.full_name,
  role: row.role,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

@Injectable()
export class MysqlEmployeeRepo implements IEmployeeRepository, OnModuleDestroy {
  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<Employee | null> {
    const [rows] = await this.pool.query<EmployeeRow[]>('SELECT * FROM employees WHERE id = ? LIMIT 1', [id]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<Employee | null> {
    const [rows] = await this.pool.query<EmployeeRow[]>('SELECT * FROM employees WHERE email = ? LIMIT 1', [email]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findAll(): Promise<Employee[]> {
    const [rows] = await this.pool.query<EmployeeRow[]>('SELECT * FROM employees ORDER BY created_at DESC');
    return rows.map(mapRow);
  }

  async create(input: CreateEmployeeInput): Promise<Employee> {
    // TODO: generate UUID id in service layer or here before insert
    throw new Error('MysqlEmployeeRepo.create not implemented');
  }

  async update(id: string, input: UpdateEmployeeInput): Promise<Employee | null> {
    throw new Error('MysqlEmployeeRepo.update not implemented');
  }

  async delete(id: string): Promise<boolean> {
    throw new Error('MysqlEmployeeRepo.delete not implemented');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
