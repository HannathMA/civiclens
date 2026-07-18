-- ============================================================
-- CivicLens Initial Schema
-- Run once on a fresh PostgreSQL + PostGIS database
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- fuzzy text search

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone           VARCHAR(20)  UNIQUE NOT NULL,
  name            VARCHAR(255),
  role            VARCHAR(20)  NOT NULL DEFAULT 'citizen'
                    CHECK (role IN ('citizen','authority','admin')),
  authority_id    UUID,  -- FK added after authorities table
  trust_score     FLOAT        NOT NULL DEFAULT 1.0,
  report_count    INT          NOT NULL DEFAULT 0,
  verified_at     TIMESTAMPTZ,
  last_login_at   TIMESTAMPTZ,
  is_banned       BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AUTHORITIES
-- ============================================================
CREATE TABLE IF NOT EXISTS authorities (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            VARCHAR(255) NOT NULL,
  type            VARCHAR(50)  NOT NULL
                    CHECK (type IN ('fire_force','police','pwd','kseb','water_authority','disaster_management')),
  jurisdiction    GEOMETRY(MULTIPOLYGON, 4326),
  contact_phone   VARCHAR(20),
  contact_email   VARCHAR(255),
  on_call_phone   VARCHAR(20),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Add FK from users → authorities
ALTER TABLE users
  ADD CONSTRAINT fk_users_authority
  FOREIGN KEY (authority_id) REFERENCES authorities(id)
  ON DELETE SET NULL;

-- ============================================================
-- REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS reports (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id      UUID REFERENCES users(id) ON DELETE SET NULL,

  -- Media
  media_urls       JSONB        NOT NULL DEFAULT '[]',
  transcript       TEXT,         -- voice-to-text result

  -- Text input
  description      TEXT,

  -- Location
  location         GEOMETRY(POINT, 4326),
  location_address TEXT,

  -- Classification
  severity         VARCHAR(20)  NOT NULL
                     CHECK (severity IN ('low','medium','high','critical')),
  category         VARCHAR(50), -- user-selected category hint
  ai_category      VARCHAR(50), -- AI-assigned
  ai_confidence    FLOAT,        -- 0.0 – 1.0

  -- Routing
  authority_id     UUID REFERENCES authorities(id) ON DELETE SET NULL,

  -- Status
  status           VARCHAR(30)  NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','received','in_progress','resolved','false_report','moderation')),

  -- Trust & dedup
  trust_score      FLOAT        NOT NULL DEFAULT 1.0,
  is_merged        BOOLEAN      NOT NULL DEFAULT FALSE,
  parent_report_id UUID REFERENCES reports(id) ON DELETE SET NULL,
  merged_count     INT          NOT NULL DEFAULT 1,

  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- REPORT MERGES
-- ============================================================
CREATE TABLE IF NOT EXISTS report_merges (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_report_id    UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  duplicate_report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  similarity_score    FLOAT,
  auto_merged         BOOLEAN NOT NULL DEFAULT TRUE,
  merged_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- REPORT STATUS LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS report_status_log (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id   UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  status      VARCHAR(30) NOT NULL,
  updated_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  notes       TEXT,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ESCALATION CALLS
-- ============================================================
CREATE TABLE IF NOT EXISTS escalation_calls (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id   UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  call_status VARCHAR(30) CHECK (call_status IN ('initiated','answered','no_answer','verified','denied','sms_sent','backup_notified')),
  verified    BOOLEAN,
  twilio_sid  VARCHAR(100),
  audit_log   JSONB DEFAULT '[]'::jsonb,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- OTP SESSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS otp_sessions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone       VARCHAR(20)  NOT NULL,
  otp_hash    VARCHAR(255) NOT NULL,
  expires_at  TIMESTAMPTZ  NOT NULL,
  verified    BOOLEAN      NOT NULL DEFAULT FALSE,
  attempts    INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_reports_location        ON reports USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_reports_status          ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_severity        ON reports(severity);
CREATE INDEX IF NOT EXISTS idx_reports_authority       ON reports(authority_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter        ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_created         ON reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_authorities_jurisdiction ON authorities USING GIST(jurisdiction);
CREATE INDEX IF NOT EXISTS idx_status_log_report       ON report_status_log(report_id);
CREATE INDEX IF NOT EXISTS idx_otp_phone               ON otp_sessions(phone);
