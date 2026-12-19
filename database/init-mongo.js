// MongoDB schema + seed (applied by docker-entrypoint-initdb.d on a fresh volume)
// Database name follows MONGO_DATABASE (defaults to absensi).
const dbName = typeof process !== 'undefined' && process.env && process.env.MONGO_DATABASE
  ? process.env.MONGO_DATABASE
  : 'absensi';
const targetDb = db.getSiblingDB(dbName);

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
targetDb.auditLogs.createIndex({ eventId: 1 }, { unique: true });
targetDb.auditLogs.createIndex({ ts: -1 });
targetDb.auditLogs.createIndex({ action: 1, ts: -1 });
targetDb.auditLogs.createIndex({ actorId: 1, ts: -1 });
targetDb.auditLogs.createIndex({ actorEmail: 1, ts: -1 });
targetDb.auditLogs.createIndex({ targetEmail: 1, ts: -1 });

/* ---------------------------------- seed ---------------------------------- */
// MongoDB uses ObjectId `_id`, so seeded accounts have different ids than the
// SQL seeds (which use UUIDs). Password for all accounts: password123
const PASSWORD_HASH = '$2b$10$Evk4mmxQl0qxpQ/IZqiCseafaRdw68FuXsW9aQlcEhB3QMwDWiKnO';
const now = new Date();

const seedUsers = [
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
];

seedUsers.forEach((user) => {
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

print(`MongoDB "${dbName}" initialised: employees, attendances, auditLogs + ${seedUsers.length} seed users`);
