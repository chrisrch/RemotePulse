-- Idempotent MongoDB migration for an EXISTING database.
-- Apply with:
--   docker exec -i absensi-mongodb mongosh "mongodb://absensi:absensi_secret@127.0.0.1:27017/absensi?authSource=admin" < database/migrate-mongo.js
--
-- Safe to re-run: createIndex is idempotent and seed uses upsert.

const targetDb = db.getSiblingDB(typeof MONGO_DATABASE !== 'undefined' && MONGO_DATABASE ? MONGO_DATABASE : 'absensi');

/* ------------------------------- employees ------------------------------- */
targetDb.employees.createIndex({ email: 1 }, { unique: true });
targetDb.employees.createIndex({ createdAt: -1 });
targetDb.employees.createIndex({ role: 1 });

/* ------------------------------ attendances ------------------------------ */
targetDb.attendances.createIndex({ employeeId: 1, date: 1 }, { unique: true });
targetDb.attendances.createIndex({ status: 1, clockInAt: -1 });
targetDb.attendances.createIndex({ clockInAt: -1 });
targetDb.attendances.createIndex({ employeeId: 1, clockInAt: -1 });

/* ------------------------------- auditLogs -------------------------------- */
if (targetDb.getCollectionNames().indexOf('auditLogs') === -1) {
  targetDb.createCollection('auditLogs');
}
targetDb.auditLogs.createIndex({ eventId: 1 }, { unique: true });
targetDb.auditLogs.createIndex({ ts: -1 });
targetDb.auditLogs.createIndex({ action: 1, ts: -1 });
targetDb.auditLogs.createIndex({ actorId: 1, ts: -1 });
targetDb.auditLogs.createIndex({ actorEmail: 1, ts: -1 });
targetDb.auditLogs.createIndex({ targetEmail: 1, ts: -1 });

/* ---------------------------------- seed ---------------------------------- */
const PASSWORD_HASH = '$2b$10$Evk4mmxQl0qxpQ/IZqiCseafaRdw68FuXsW9aQlcEhB3QMwDWiKnO';
const now = new Date();

[
  {
    _id: ObjectId('64b000000000000000000001'),
    email: 'hrd@absensi.test',
    fullName: 'Siti HRD Admin',
    role: 'ADMIN_HRD',
    jobTitle: 'HR Manager',
    department: 'HRD',
  },
  {
    _id: ObjectId('64b000000000000000000002'),
    email: 'budi@absensi.test',
    fullName: 'Budi Karyawan',
    role: 'EMPLOYEE',
    jobTitle: 'Software Engineer',
    department: 'Engineering',
  },
  {
    _id: ObjectId('64b000000000000000000003'),
    email: 'supervisor@absensi.test',
    fullName: 'Joni Supervisor',
    role: 'SUPERVISOR',
    jobTitle: 'Supervisor',
    department: 'Supervisor',
  },
].forEach((user) => {
  targetDb.employees.updateOne(
    { email: user.email },
    {
      $setOnInsert: {
        ...user,
        passwordHash: PASSWORD_HASH,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true },
  );
});

print(`MongoDB "${targetDb.getName()}" migrated: collections/indexes ensured, ${targetDb.employees.countDocuments()} employees`);
