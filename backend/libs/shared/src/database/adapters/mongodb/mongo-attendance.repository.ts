import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Collection, Db, Filter, MongoClient, ObjectId, WithId } from 'mongodb';
import { MONGO_CLIENT } from '../../repository.tokens';
import { Attendance, CreateAttendanceInput, UpdateAttendanceInput } from '../../../domain/attendance.entity';
import { FindAttendanceFilter, IAttendanceRepository } from '../../interfaces/attendance.repository';

interface AttendanceDoc {
  _id: ObjectId;
  employeeId: ObjectId | string;
  attendanceDate: string; // YYYY-MM-DD
  clockInAt: Date;
  clockOutAt: Date | null;
  photoPath: string | null;
  status: Attendance['status'];
  createdAt: Date;
  updatedAt: Date;
}

const mapDoc = (doc: WithId<AttendanceDoc>): Attendance => ({
  id: doc._id.toHexString(),
  employeeId: doc.employeeId instanceof ObjectId ? doc.employeeId.toHexString() : doc.employeeId,
  attendanceDate: doc.attendanceDate,
  clockInAt: doc.clockInAt,
  clockOutAt: doc.clockOutAt,
  photoPath: doc.photoPath,
  status: doc.status,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

@Injectable()
export class MongoAttendanceRepo implements IAttendanceRepository, OnModuleDestroy {
  private readonly db: Db;
  private readonly collection: Collection<AttendanceDoc>;

  constructor(@Inject(MONGO_CLIENT) private readonly client: MongoClient) {
    this.db = this.client.db(process.env.MONGO_DATABASE ?? 'absensi');
    this.collection = this.db.collection<AttendanceDoc>('attendances');
  }

  async findById(id: string): Promise<Attendance | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async findAll(filter?: FindAttendanceFilter): Promise<Attendance[]> {
    const query: Filter<AttendanceDoc> = {};
    if (filter?.employeeId && ObjectId.isValid(filter.employeeId)) {
      query.employeeId = new ObjectId(filter.employeeId);
    }
    if (filter?.fromDate || filter?.toDate) {
      query.attendanceDate = {
        ...(filter.fromDate ? { $gte: filter.fromDate } : {}),
        ...(filter.toDate ? { $lte: filter.toDate } : {}),
      };
    }
    const docs = await this.collection.find(query).sort({ clockInAt: -1 }).toArray();
    return docs.map(mapDoc);
  }

  async findByEmployeeAndDate(employeeId: string, date: string): Promise<Attendance | null> {
    if (!ObjectId.isValid(employeeId)) return null;
    const doc = await this.collection.findOne({ employeeId: new ObjectId(employeeId), attendanceDate: date });
    return doc ? mapDoc(doc) : null;
  }

  async create(input: CreateAttendanceInput): Promise<Attendance> {
    throw new Error('MongoAttendanceRepo.create not implemented');
  }

  async update(id: string, input: UpdateAttendanceInput): Promise<Attendance | null> {
    throw new Error('MongoAttendanceRepo.update not implemented');
  }

  async delete(id: string): Promise<boolean> {
    throw new Error('MongoAttendanceRepo.delete not implemented');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.close().catch(() => undefined);
  }
}
