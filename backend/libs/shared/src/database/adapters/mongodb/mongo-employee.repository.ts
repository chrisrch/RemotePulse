import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Collection, Db, MongoClient, ObjectId, WithId } from 'mongodb';
import { MONGO_CLIENT } from '../../repository.tokens';
import { CreateEmployeeInput, Employee, UpdateEmployeeInput } from '../../../domain/employee.entity';
import { IEmployeeRepository } from '../../interfaces/employee.repository';

interface EmployeeDoc {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  fullName: string;
  role: Employee['role'];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const mapDoc = (doc: WithId<EmployeeDoc>): Employee => ({
  id: doc._id.toHexString(),
  email: doc.email,
  passwordHash: doc.passwordHash,
  fullName: doc.fullName,
  role: doc.role,
  isActive: doc.isActive,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

@Injectable()
export class MongoEmployeeRepo implements IEmployeeRepository, OnModuleDestroy {
  private readonly db: Db;
  private readonly collection: Collection<EmployeeDoc>;

  constructor(@Inject(MONGO_CLIENT) private readonly client: MongoClient) {
    this.db = this.client.db(process.env.MONGO_DATABASE ?? 'absensi');
    this.collection = this.db.collection<EmployeeDoc>('employees');
  }

  async findById(id: string): Promise<Employee | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async findByEmail(email: string): Promise<Employee | null> {
    const doc = await this.collection.findOne({ email });
    return doc ? mapDoc(doc) : null;
  }

  async findAll(): Promise<Employee[]> {
    const docs = await this.collection.find().sort({ createdAt: -1 }).toArray();
    return docs.map(mapDoc);
  }

  async create(input: CreateEmployeeInput): Promise<Employee> {
    throw new Error('MongoEmployeeRepo.create not implemented');
  }

  async update(id: string, input: UpdateEmployeeInput): Promise<Employee | null> {
    throw new Error('MongoEmployeeRepo.update not implemented');
  }

  async delete(id: string): Promise<boolean> {
    throw new Error('MongoEmployeeRepo.delete not implemented');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.close().catch(() => undefined);
  }
}
