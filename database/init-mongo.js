// MongoDB collection skeleton (applied by docker-entrypoint-initdb.d)
// Mongo shell creates the target DB implicitly on first write.
const targetDb = db.getSiblingDB("absensi");

targetDb.createCollection("employees");
targetDb.employees.createIndex({ email: 1 }, { unique: true });

targetDb.createCollection("attendances");
targetDb.attendances.createIndex({ employee_id: 1, attendance_date: 1 }, { unique: true });
