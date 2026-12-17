import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  EmployeeInput,
  EmployeePatch,
  EmployeeRecord,
  Paginated,
  PageQuery,
  MONGO_DB,
} from '@apps/shared';
import { Collection, Db, Filter, ObjectId, WithId } from 'mongodb';
import { IEmployeeRepository } from '../../repositories/employee-repository.interface';
import { EmployeeLookupDto } from '@apps/dto/employee';
import { mongoDuplicateKey } from '@apps/database/mongo/mongo-connection';
import { Role } from '@apps/dto/user';

interface EmployeeDoc {
  _id: ObjectId;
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

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toRecord(doc: WithId<EmployeeDoc>): EmployeeRecord {
  return {
    id: doc._id.toHexString(),
    email: doc.email,
    fullName: doc.fullName,
    passwordHash: doc.passwordHash,
    role: doc.role,
    jobTitle: doc.jobTitle ?? null,
    department: doc.department ?? null,
    active: doc.active,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Native MongoDB driver repository. */
@Injectable()
export class MongoEmployeeRepository implements IEmployeeRepository {
  private readonly collection: Collection<EmployeeDoc>;

  constructor(@Inject(MONGO_DB) db: Db) {
    this.collection = db.collection<EmployeeDoc>('employees');
  }

  async list(query: PageQuery): Promise<Paginated<EmployeeRecord>> {
    const filter: Filter<EmployeeDoc> = {};
    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ email: rx }, { fullName: rx }, { jobTitle: rx }, { department: rx }];
    }
    const [total, docs] = await Promise.all([
      this.collection.countDocuments(filter),
      this.collection
        .find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .toArray(),
    ]);
    return { items: docs.map(toRecord), total, page: query.page, limit: query.limit };
  }

  async findById(id: string): Promise<EmployeeRecord | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    return doc ? toRecord(doc) : null;
  }

  async findByEmail(email: string): Promise<EmployeeRecord | null> {
    const doc = await this.collection.findOne({ email: email.toLowerCase() });
    return doc ? toRecord(doc) : null;
  }

  async lookup(ids: string[]): Promise<EmployeeLookupDto[]> {
    const oids = ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    if (oids.length === 0) return [];
    const docs = await this.collection
      .find({ _id: { $in: oids } }, { projection: { fullName: 1, email: 1 } })
      .toArray();
    return docs.map((d) => ({ id: d._id.toHexString(), fullName: d.fullName, email: d.email }));
  }

  async create(input: EmployeeInput): Promise<EmployeeRecord> {
    const oid = ObjectId.isValid(input.id) ? new ObjectId(input.id) : new ObjectId();
    const doc: EmployeeDoc = {
      _id: oid,
      email: input.email.toLowerCase(),
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      role: input.role,
      jobTitle: input.jobTitle,
      department: input.department,
      active: input.active,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    };
    try {
      await this.collection.insertOne(doc);
    } catch (err) {
      if (mongoDuplicateKey(err)) throw new ConflictError('Email already registered');
      throw err;
    }
    return toRecord(doc as WithId<EmployeeDoc>);
  }

  async update(id: string, patch: EmployeePatch): Promise<EmployeeRecord | null> {
    if (!ObjectId.isValid(id)) return null;
    const set: Partial<EmployeeDoc> = {};
    for (const key of Object.keys(patch) as (keyof EmployeePatch)[]) {
      const value = patch[key];
      if (value === undefined) continue;
      (set as Record<string, unknown>)[key] = key === 'email' ? String(value).toLowerCase() : value;
    }
    if (Object.keys(set).length === 0) return this.findById(id);
    try {
      const updated = await this.collection.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: set },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : null;
    } catch (err) {
      if (mongoDuplicateKey(err)) throw new ConflictError('Email already registered');
      throw err;
    }
  }

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;
    const res = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return res.deletedCount > 0;
  }
}
