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
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by CHAR(36) NULL,
  reviewed_at DATETIME(3) NULL,
  review_note VARCHAR(500) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_attendances_employee FOREIGN KEY (employee_id) REFERENCES employees (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT uq_attendances_employee_date UNIQUE (employee_id, date),
  INDEX idx_attendances_employee_clock (employee_id, clock_in_at DESC),
  INDEX idx_attendances_clock (clock_in_at DESC),
  INDEX idx_attendances_status_clock (status, clock_in_at DESC),
  INDEX idx_attendances_date (date DESC)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  event_id    CHAR(36)     NOT NULL,
  ts          DATETIME(3)  NOT NULL,
  action      VARCHAR(60)  NOT NULL,
  actor_id    VARCHAR(64)  NULL,
  actor_email VARCHAR(190) NULL,
  actor_role  VARCHAR(20)  NULL,
  target_id   VARCHAR(64)  NULL,
  target_email VARCHAR(190) NULL,
  outcome     VARCHAR(10)  NOT NULL,
  status_code INT          NOT NULL,
  duration_ms INT          NOT NULL,
  ip          VARCHAR(64)  NULL,
  user_agent  VARCHAR(500) NULL,
  trace_id    CHAR(36)     NOT NULL,
  reason      VARCHAR(500) NULL,
  PRIMARY KEY (event_id),
  KEY idx_audit_ts (ts),
  KEY idx_audit_actor_ts (actor_id, ts),
  KEY idx_audit_actor_email_ts (actor_email, ts),
  KEY idx_audit_action_ts (action, ts),
  KEY idx_audit_target_email_ts (target_email, ts),
  KEY idx_audit_outcome_ts (outcome, ts)
) ENGINE=InnoDB;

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
