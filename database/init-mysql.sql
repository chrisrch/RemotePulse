CREATE DATABASE IF NOT EXISTS absensi;
USE absensi;

CREATE TABLE IF NOT EXISTS employees (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(191) NOT NULL,
  role ENUM('EMPLOYEE', 'ADMIN_HRD', 'SUPERVISOR') NOT NULL DEFAULT 'EMPLOYEE',
  job_title VARCHAR(120) NULL,
  department VARCHAR(120) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_employees_role (role)
);

CREATE TABLE IF NOT EXISTS attendances (
  id CHAR(36) PRIMARY KEY,
  employee_id CHAR(36) NOT NULL,
  date DATE NOT NULL,
  clock_in_at DATETIME(3) NOT NULL,
  photo_path VARCHAR(255) NOT NULL,
  note VARCHAR(500) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_attendances_employee FOREIGN KEY (employee_id) REFERENCES employees (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT uq_attendances_employee_date UNIQUE (employee_id, date),
  INDEX idx_attendances_employee_clock (employee_id, clock_in_at DESC),
  INDEX idx_attendances_clock (clock_in_at DESC)
);

INSERT INTO employees (id, email, password_hash, full_name, role, job_title, department, active)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'hrd@absensi.test',
   '$2b$10$Evk4mmxQl0qxpQ/IZqiCseafaRdw68FuXsW9aQlcEhB3QMwDWiKnO',
   'Siti HRD Admin', 'ADMIN_HRD', 'HR Manager', 'HRD', 1),
  ('22222222-2222-4222-8222-222222222222', 'budi@absensi.test',
   '$2b$10$Evk4mmxQl0qxpQ/IZqiCseafaRdw68FuXsW9aQlcEhB3QMwDWiKnO',
   'Budi Karyawan', 'EMPLOYEE', 'Software Engineer', 'Engineering', 1),
  ('11119991-1111-4111-8111-111111111111', 'supervisor@absensi.test',
   '$2b$10$Evk4mmxQl0qxpQ/IZqiCseafaRdw68FuXsW9aQlcEhB3QMwDWiKnO',
   'Joni Supervisor', 'SUPERVISOR', 'Supervisor', 'Supervisor', 1);
