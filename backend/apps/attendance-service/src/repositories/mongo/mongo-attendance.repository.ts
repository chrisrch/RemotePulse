import { Inject, Injectable } from '@nestjs/common';

import { Collection, Db, Filter, ObjectId, WithId } from 'mongodb';
import { IAttendanceRepository } from '../attendance-repository.interface';
import { MONGO_DB } from '@apps/database';
import { AttendanceInput, AttendanceListQuery, AttendanceRecord, AttendanceUpdateInput } from '@apps/dto/attendance';
import { PageQuery, Paginated } from '@apps/shared';

export interface AttendanceDoc {
  _id: ObjectId;
  employeeId: string;
  date: string; // YYYY-MM-DD (strings compare lexicographically -> range queries work)
  clockInAt: Date;
  updatedAt: Date;
  photoPath: string;
  note: string | null;
  status?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  reviewNote?: string | null;
  createdAt: Date;
}

function toRecord(doc: WithId<AttendanceDoc>): AttendanceRecord {
  return {
    id: doc._id.toHexString(),
    employeeId: doc.employeeId,
    date: doc.date,
    clockInAt: doc.clockInAt,
    updatedAt: doc.updatedAt ?? doc.createdAt,
    photoPath: doc.photoPath,
    note: doc.note ?? null,
    status: (doc.status as AttendanceRecord['status']) ?? 'PENDING',
    reviewedBy: doc.reviewedBy ?? null,
    reviewedAt: doc.reviewedAt ?? null,
    reviewNote: doc.reviewNote ?? null,
    createdAt: doc.createdAt,
  };
}

@Injectable()
export class MongoAttendanceRepository implements IAttendanceRepository {
  private readonly collection: Collection<AttendanceDoc>;

  constructor(@Inject(MONGO_DB) db: Db) {
    this.collection = db.collection<AttendanceDoc>('attendances');
  }

  async create(input: AttendanceInput): Promise<AttendanceRecord> {
    const oid = ObjectId.isValid(input.id) ? new ObjectId(input.id) : new ObjectId();
    const doc: AttendanceDoc = {
      _id: oid,
      employeeId: input.employeeId,
      date: input.date,
      clockInAt: input.clockInAt,
      updatedAt: input.updatedAt,
      photoPath: input.photoPath,
      note: input.note,
      status: input.status,
      reviewedBy: input.reviewedBy,
      reviewedAt: input.reviewedAt,
      reviewNote: input.reviewNote,
      createdAt: input.createdAt,
    };
    await this.collection.insertOne(doc);
    return toRecord(doc as WithId<AttendanceDoc>);
  }

  async findById(id: string): Promise<AttendanceRecord | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    return doc ? toRecord(doc) : null;
  }

  async findByEmployeeAndDate(employeeId: string, date: string): Promise<AttendanceRecord | null> {
    const doc = await this.collection.findOne({ employeeId, date });
    return doc ? toRecord(doc) : null;
  }

  async update(id: string, patch: AttendanceUpdateInput): Promise<AttendanceRecord | null> {
    if (!ObjectId.isValid(id)) return null;
    const set: Partial<AttendanceDoc> = { updatedAt: patch.updatedAt };
    if (patch.note !== undefined) set.note = patch.note;
    if (patch.photoPath !== undefined) set.photoPath = patch.photoPath;
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.reviewedBy !== undefined) set.reviewedBy = patch.reviewedBy;
    if (patch.reviewedAt !== undefined) set.reviewedAt = patch.reviewedAt;
    if (patch.reviewNote !== undefined) set.reviewNote = patch.reviewNote;

    const doc = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: set },
      { returnDocument: 'after' },
    );
    return doc ? toRecord(doc) : null;
  }

  async listByEmployee(employeeId: string, query: PageQuery): Promise<Paginated<AttendanceRecord>> {
    return this.listAll({ employeeId }, query);
  }

  async listAll(filters: AttendanceListQuery, query: PageQuery): Promise<Paginated<AttendanceRecord>> {
    const filter: Filter<AttendanceDoc> = {};
    if (filters.employeeId) filter.employeeId = filters.employeeId;
    if (filters.employeeIds && filters.employeeIds.length > 0) filter.employeeId = { $in: filters.employeeIds };
    if (filters.from || filters.to) {
      filter.date = {};
      if (filters.from) filter.date.$gte = filters.from;
      if (filters.to) filter.date.$lte = filters.to;
    }
    if (filters.status) filter.status = filters.status;
    const [total, docs] = await Promise.all([
      this.collection.countDocuments(filter),
      this.collection
        .find(filter)
        .sort({ clockInAt: -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .toArray(),
    ]);
    return { items: docs.map(toRecord), total, page: query.page, limit: query.limit };
  }
}
