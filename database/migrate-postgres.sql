-- Idempotent migration for an EXISTING PostgreSQL database.
-- Apply with:
--   docker exec -i absensi-postgres psql -U absensi -d absensi < database/migrate-postgres.sql
--
-- Safe to re-run: every statement is guarded.

BEGIN;

/* --------------------------------- employees ------------------------------ */
ALTER TABLE employees ADD COLUMN IF NOT EXISTS job_title VARCHAR(120);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS department VARCHAR(120);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE employees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
ALTER TABLE employees ADD CONSTRAINT employees_role_check
  CHECK (role IN ('EMPLOYEE', 'ADMIN_HRD', 'SUPERVISOR'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_email ON employees (email);
CREATE INDEX IF NOT EXISTS idx_employees_role ON employees (role);

/* -------------------------------- attendances ----------------------------- */
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'PENDING';
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS reviewed_by UUID;
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS review_note VARCHAR(500);
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE attendances DROP CONSTRAINT IF EXISTS attendances_status_check;
ALTER TABLE attendances ADD CONSTRAINT attendances_status_check
  CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'));

-- Legacy rows: ensure updated_at is populated.
UPDATE attendances SET updated_at = created_at WHERE updated_at IS NULL;

-- A rejected/submitted day is unique per employee.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_attendances_employee_date'
  ) THEN
    ALTER TABLE attendances ADD CONSTRAINT uq_attendances_employee_date UNIQUE (employee_id, date);
  END IF;
EXCEPTION WHEN unique_violation THEN
  RAISE NOTICE 'Skipped uq_attendances_employee_date: duplicate (employee_id, date) rows exist';
END $$;

CREATE INDEX IF NOT EXISTS idx_attendances_employee_clock ON attendances (employee_id, clock_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendances_clock ON attendances (clock_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendances_status_clock ON attendances (status, clock_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendances_date ON attendances (date DESC);

/* --------------------------------- audit_logs ------------------------------ */
CREATE TABLE IF NOT EXISTS audit_logs (
  event_id     UUID         PRIMARY KEY,
  ts           TIMESTAMPTZ  NOT NULL,
  action       VARCHAR(60)  NOT NULL,
  actor_id     VARCHAR(64),
  actor_email  VARCHAR(190),
  actor_role   VARCHAR(20),
  target_id    VARCHAR(64),
  target_email VARCHAR(190),
  outcome      VARCHAR(10)  NOT NULL,
  status_code  INTEGER      NOT NULL,
  duration_ms  INTEGER      NOT NULL,
  ip           VARCHAR(64),
  user_agent   VARCHAR(500),
  trace_id     UUID         NOT NULL,
  reason       VARCHAR(500)
);

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS target_email VARCHAR(190);

CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_logs (ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_ts ON audit_logs (actor_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_email_ts ON audit_logs (actor_email, ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action_ts ON audit_logs (action, ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_target_email_ts ON audit_logs (target_email, ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_outcome_ts ON audit_logs (outcome, ts DESC);

COMMIT;
