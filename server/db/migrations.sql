-- Safe, idempotent migrations for extending the central `dsas` lead table
-- Preserves all existing records and enforces constraints/indexes.

CREATE TABLE IF NOT EXISTS calling_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  calling_start_time TIME NOT NULL DEFAULT '09:00:00',
  calling_end_time TIME NOT NULL DEFAULT '20:00:00',
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  default_max_retries INTEGER NOT NULL DEFAULT 3 CHECK (default_max_retries >= 0),
  enforce_calling_hours BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO calling_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE dsas
  ADD COLUMN IF NOT EXISTS consent_status VARCHAR(30) NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS calling_eligibility VARCHAR(30) NOT NULL DEFAULT 'Temporarily Blocked',
  ADD COLUMN IF NOT EXISTS eligibility_reason TEXT,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
  ADD COLUMN IF NOT EXISTS next_followup_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_retries INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS reactivated_with_consent_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'dsas_consent_status_check'
  ) THEN
    ALTER TABLE dsas
      ADD CONSTRAINT dsas_consent_status_check
      CHECK (consent_status IN ('Granted', 'Pending', 'Revoked'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'dsas_calling_eligibility_check'
  ) THEN
    ALTER TABLE dsas
      ADD CONSTRAINT dsas_calling_eligibility_check
      CHECK (calling_eligibility IN ('Eligible', 'Scheduled', 'In Progress', 'Temporarily Blocked', 'Completed', 'Excluded'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'dsas_priority_check'
  ) THEN
    ALTER TABLE dsas
      ADD CONSTRAINT dsas_priority_check
      CHECK (priority IN ('High', 'Medium', 'Low'));
  END IF;
END $$;

-- Safe data backfill for existing records
UPDATE dsas
SET do_not_contact = TRUE
WHERE status = 'Do Not Contact' AND do_not_contact = FALSE;

UPDATE dsas d
SET next_followup_at = nf.dt
FROM (
  SELECT dsa_id, MIN((followup_date + followup_time)::timestamptz) AS dt
  FROM followups
  WHERE status IN ('Pending', 'Rescheduled')
  GROUP BY dsa_id
) nf
WHERE d.id = nf.dsa_id AND d.next_followup_at IS NULL;

-- Indexes for central multi-city lead filtering and calling queue prioritization
CREATE INDEX IF NOT EXISTS idx_dsas_calling_eligibility ON dsas(calling_eligibility);
CREATE INDEX IF NOT EXISTS idx_dsas_priority ON dsas(priority);
CREATE INDEX IF NOT EXISTS idx_dsas_next_followup_at ON dsas(next_followup_at);
CREATE INDEX IF NOT EXISTS idx_dsas_do_not_contact ON dsas(do_not_contact);
CREATE INDEX IF NOT EXISTS idx_dsas_city ON dsas(city);
CREATE INDEX IF NOT EXISTS idx_dsas_state ON dsas(state);
CREATE INDEX IF NOT EXISTS idx_calls_active_status ON calls(dsa_id, call_status)
  WHERE call_status IN ('queued', 'initiated', 'ringing', 'in_progress');
CREATE UNIQUE INDEX IF NOT EXISTS idx_calls_one_active_per_dsa ON calls(dsa_id)
  WHERE call_status IN ('queued', 'initiated', 'ringing', 'in_progress');

